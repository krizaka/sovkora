package com.krizaka.sovkora.edge.infrastructure.adapter.rest;

import com.krizaka.sovkora.edge.infrastructure.config.filter.ApiKeyProduct;
import com.krizaka.sovkora.edge.infrastructure.config.filter.RequestIdFilter;
import com.krizaka.sovkora.edge.infrastructure.support.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpConnectTimeoutException;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

/**
 * Streaming reverse proxy of the edge gateway: forwards a request of a {@link ClientSurface} to the
 * backend resolved by the route table and streams the response back chunk-by-chunk; any other path
 * is a 404 and reaches no backend.
 *
 * <p>The per-chunk {@code flushBuffer()} on a virtual thread is the SSE pass-through:
 * token-by-token frames flow unbuffered for {@code text/event-stream} responses, so interactive
 * chat streaming stays synchronous through the edge (AGENTS.md §6 rule survives the migration).
 *
 * <p>Transport only: hop-by-hop headers and the platform's reserved {@code X-Sovkora-*} headers are
 * stripped, {@code X-Forwarded-*} is appended, status and body pass through verbatim —
 * authorization stays with the backend that owns the resource.
 *
 * <p>Fail fast (krizaka-internal#2132): every call passes the backend's circuit breaker. A backend
 * whose circuit is open, that refuses the connection, or that does not send its headers within the
 * response timeout is answered at once with a coded 503 and a {@code Retry-After} ({@link
 * BackendRefusal}), never with the backend's text and never by holding the request open.
 */
@RestController
public class ProxyController {

  private static final Logger logger = LoggerFactory.getLogger(ProxyController.class);

  /** Hop-by-hop request/response headers that must not be forwarded (RFC 9110 §7.6.1). */
  private static final Set<String> HOP_BY_HOP_HEADERS =
      Set.of(
          "connection",
          "keep-alive",
          "proxy-authenticate",
          "proxy-authorization",
          "te",
          "trailer",
          "transfer-encoding",
          "upgrade",
          "expect",
          "host",
          "content-length");

  /**
   * Request headers the platform reserves for itself (ADR-091): whatever names an identity between
   * services is written by a service, never by a client, so a client's copy is dropped here. Who is
   * calling is the session token the edge forwards (or the one it exchanged an API key for), which
   * each service verifies itself.
   */
  private static final String RESERVED_HEADER_PREFIX = "x-sovkora-";

  private static final int STREAM_BUFFER_BYTES = 8192;

  /** Bodies that stay open and may be silent between two frames: they get the stream idle time. */
  private static final List<MediaType> STREAMING_TYPES =
      List.of(
          MediaType.TEXT_EVENT_STREAM,
          MediaType.APPLICATION_NDJSON,
          MediaType.parseMediaType("application/stream+json"));

  private final RestClient proxyRestClient;
  private final RouteResolver routeResolver;
  private final BackendBreaker backendBreaker;
  private final BodyIdleGuard bodyIdleGuard;

  public ProxyController(
      RestClient proxyRestClient,
      RouteResolver routeResolver,
      BackendBreaker backendBreaker,
      BodyIdleGuard bodyIdleGuard) {
    this.bodyIdleGuard = Objects.requireNonNull(bodyIdleGuard, "BodyIdleGuard cannot be null");
    this.proxyRestClient = Objects.requireNonNull(proxyRestClient, "RestClient cannot be null");
    this.routeResolver = Objects.requireNonNull(routeResolver, "RouteResolver cannot be null");
    this.backendBreaker = Objects.requireNonNull(backendBreaker, "BackendBreaker cannot be null");
  }

  /**
   * Catch-all proxy entry point — a client surface's request not served by the edge itself is
   * forwarded, for the methods an API uses. TRACE is not among them: it echoes the request, headers
   * included, and a proxy has no reason to carry it (krizaka-internal#4361).
   */
  @RequestMapping(
      value = "/**",
      method = {
        RequestMethod.GET,
        RequestMethod.HEAD,
        RequestMethod.POST,
        RequestMethod.PUT,
        RequestMethod.PATCH,
        RequestMethod.DELETE,
        RequestMethod.OPTIONS
      })
  public void proxy(HttpServletRequest request, HttpServletResponse response) throws IOException {
    if (!ClientSurface.forwards(request.getRequestURI())) {
      // Only what a client calls leaves the edge (krizaka-restricted#348): a backend's actuator,
      // its /internal surface or any other path is not served from outside.
      PathRefusal.NOT_FORWARDED.write(response);
      return;
    }
    URI backend = routeResolver.resolve(request.getRequestURI());
    Optional<URI> forwardable =
        TargetUriResolver.resolve(backend, request.getRequestURI(), request.getQueryString());
    if (forwardable.isEmpty()) {
      // A path not in normal form could be re-normalised by the backend into a route the edge did
      // not choose (krizaka-internal#4361): refused before any backend is called.
      // The path alone tells which part is at fault: a clean query on a bad path is the path's.
      boolean pathAtFault =
          TargetUriResolver.resolve(backend, request.getRequestURI(), null).isEmpty();
      (pathAtFault ? PathRefusal.NOT_NORMAL : PathRefusal.QUERY_NOT_NORMAL).write(response);
      return;
    }
    URI target = forwardable.get();
    BackendAdmission admission = backendBreaker.admit(backend);
    switch (admission) {
      case BackendAdmission.Refused(Duration retryAfter) ->
          BackendRefusal.UNAVAILABLE.write(response, retryAfter);
      case BackendAdmission.Granted(BackendCall call) ->
          forward(request, response, backend, target, call);
    }
  }

  /** Forwards one admitted call and reports its outcome to the backend's circuit. */
  private void forward(
      HttpServletRequest request,
      HttpServletResponse response,
      URI backend,
      URI target,
      BackendCall call)
      throws IOException {
    try {
      RestClient.RequestBodySpec spec =
          proxyRestClient
              .method(HttpMethod.valueOf(request.getMethod()))
              .uri(target)
              .headers(headers -> copyRequestHeaders(request, headers::add));
      if (hasBody(request)) {
        spec.body(outputStream -> request.getInputStream().transferTo(outputStream));
      }
      spec.exchange(
          (clientRequest, clientResponse) -> {
            call.answered(clientResponse.getStatusCode().value());
            relayResponse(clientResponse, response);
            return null;
          });
    } catch (ResourceAccessException e) {
      call.failed(e);
      BackendRefusal refusal =
          isResponseTimeout(e) ? BackendRefusal.TIMEOUT : BackendRefusal.UNAVAILABLE;
      if (refusal == BackendRefusal.TIMEOUT) {
        logger.warn("Backend timed out for {} {}", request.getMethod(), target, e);
      } else {
        logger.warn("Backend unreachable for {} {}", request.getMethod(), target, e);
      }
      if (response.isCommitted()) {
        // Part of the body is already with the client: end the connection abnormally rather than
        // let a clean end pass a cut body for a complete one.
        throw new IOException("backend went silent mid-response", e);
      }
      refusal.write(response, backendBreaker.retryAfter(backend));
    } catch (UncheckedIOException e) {
      // Client disconnected mid-stream (SSE tab closed) — nothing left to relay.
      logger.debug("client closed the stream for {} {}", request.getMethod(), target, e);
    } finally {
      call.released();
    }
  }

  /** A response timeout, as opposed to a connect timeout, which is a backend not reachable. */
  private static boolean isResponseTimeout(ResourceAccessException e) {
    for (Throwable cause = e; cause != null; cause = cause.getCause()) {
      if (cause instanceof HttpConnectTimeoutException) {
        return false;
      }
      if (cause instanceof HttpTimeoutException) {
        return true;
      }
    }
    return false;
  }

  private void copyRequestHeaders(HttpServletRequest request, HeaderSink sink) {
    for (String name : Collections.list(request.getHeaderNames())) {
      if (HOP_BY_HOP_HEADERS.contains(name.toLowerCase(Locale.ROOT))
          || RequestIdFilter.HEADER.equalsIgnoreCase(name)
          || name.toLowerCase(Locale.ROOT).startsWith(RESERVED_HEADER_PREFIX)) {
        continue;
      }
      for (String value : Collections.list(request.getHeaders(name))) {
        sink.add(name, value);
      }
    }
    // The one id of this request (RequestIdFilter): the caller's when well-formed, else generated.
    Object requestId = request.getAttribute(RequestIdFilter.ATTRIBUTE);
    if (requestId != null) {
      sink.add(RequestIdFilter.HEADER, requestId.toString());
    }
    // The product the exchanged key declared, set by the edge itself: the loop above dropped any
    // x-sovkora-* header a client sent, so this is the only way one reaches a backend.
    if (request.getAttribute(ApiKeyProduct.ATTRIBUTE) instanceof String product) {
      sink.add(ApiKeyProduct.HEADER, product);
    }
    String existingForwardedFor = request.getHeader("X-Forwarded-For");
    sink.add(
        "X-Forwarded-For",
        existingForwardedFor != null
            ? (existingForwardedFor + ", " + request.getRemoteAddr())
            : request.getRemoteAddr());
    sink.add("X-Forwarded-Proto", request.getScheme());
    sink.add("X-Forwarded-Host", request.getServerName() + ":" + request.getServerPort());
  }

  private void relayResponse(
      org.springframework.http.client.ClientHttpResponse clientResponse,
      HttpServletResponse response)
      throws IOException {
    boolean streaming = isStreaming(clientResponse.getHeaders().getContentType());
    byte[] buffer = new byte[STREAM_BUFFER_BYTES];
    try (InputStream in = bodyIdleGuard.guard(clientResponse.getBody(), streaming)) {
      int read;
      if (streaming) {
        // The headers of a stream reach the client at once; its first frame may be far off.
        relayHead(clientResponse, response);
        response.flushBuffer();
        read = in.read(buffer);
      } else {
        // A REST body is read first, so a backend silent from the start is still a clean 503.
        read = in.read(buffer);
        relayHead(clientResponse, response);
      }
      while (read != -1) {
        writeToClient(response, buffer, read);
        read = in.read(buffer);
      }
    }
  }

  private static boolean isStreaming(MediaType contentType) {
    return contentType != null && STREAMING_TYPES.stream().anyMatch(contentType::isCompatibleWith);
  }

  private static void relayHead(
      org.springframework.http.client.ClientHttpResponse clientResponse,
      HttpServletResponse response)
      throws IOException {
    response.setStatus(clientResponse.getStatusCode().value());
    clientResponse
        .getHeaders()
        .forEach(
            (name, values) -> {
              if (!HOP_BY_HOP_HEADERS.contains(name.toLowerCase(Locale.ROOT))
                  && !RequestIdFilter.HEADER.equalsIgnoreCase(name)) {
                values.forEach(value -> response.addHeader(name, value));
              }
            });
  }

  /**
   * Writes one upstream chunk to the client. A failure here is the client leaving (a closed tab, a
   * Broken pipe), not the backend: it is raised as {@link UncheckedIOException} so the exchange
   * does not wrap it as a {@code ResourceAccessException} and the caller does not report the
   * backend as unreachable (krizaka-internal#2597).
   */
  private static void writeToClient(HttpServletResponse response, byte[] buffer, int length) {
    try {
      response.getOutputStream().write(buffer, 0, length);
      // Unbuffered relay: each upstream chunk (an SSE frame, a token) reaches the
      // client immediately instead of waiting for the response buffer to fill.
      response.flushBuffer();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static boolean hasBody(HttpServletRequest request) {
    return request.getContentLengthLong() > 0 || request.getHeader("Transfer-Encoding") != null;
  }

  /** Local functional sink so header copying stays testable without Spring types. */
  @FunctionalInterface
  interface HeaderSink {
    void add(String name, String value);
  }
}
