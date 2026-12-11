package com.krizaka.sovkora.edge.infrastructure.adapter.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.krizaka.sovkora.edge.infrastructure.config.EdgeRoutesProperties;
import com.sun.net.httpserver.*;
import io.micrometer.core.instrument.MeterRegistry;
import java.io.*;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.LockSupport;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * The edge fails fast (krizaka-internal#2132): a backend that is slow, down or failing is answered
 * at once with a coded 503 and a {@code Retry-After}, and its circuit breaker stops sending it
 * traffic until a probe finds it healthy again. Each scenario has its own stub backend, so its own
 * breaker.
 */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "management.server.port=0",
      "sovkora.edge.backend.timeouts.connect=1s",
      "sovkora.edge.backend.timeouts.response=400ms",
      "sovkora.edge.backend.timeouts.read=500ms",
      "sovkora.edge.backend.timeouts.stream-idle=800ms",
      "sovkora.edge.backend.breaker.failure-rate-percent=50",
      "sovkora.edge.backend.breaker.slow-call-threshold=10s",
      "sovkora.edge.backend.breaker.slow-call-rate-percent=100",
      "sovkora.edge.backend.breaker.window-calls=4",
      "sovkora.edge.backend.breaker.minimum-calls=3",
      "sovkora.edge.backend.breaker.open-duration=1s",
      "sovkora.edge.backend.breaker.half-open-calls=1",
      "sovkora.edge.backend.retry-after=7s"
    })
class ProxyFastFailTest {

  private static final Duration RESPONSE_TIMEOUT = Duration.ofMillis(400);

  /** The route table's key, read from its binding so the test follows a rename of the prefix. */
  private static final String ROUTES =
      EdgeRoutesProperties.class.getAnnotation(ConfigurationProperties.class).prefix() + ".routes";

  private static HttpServer slowBackend;
  private static HttpServer failingBackend;
  private static HttpServer recoveringBackend;
  private static final AtomicInteger failingCalls = new AtomicInteger();
  private static final AtomicInteger recoveringCalls = new AtomicInteger();
  private static final AtomicBoolean recovered = new AtomicBoolean();

  @LocalServerPort private int edgePort;
  @Autowired private MeterRegistry meters;

  private final HttpClient client = HttpClient.newHttpClient();

  @BeforeAll
  static void startBackends() throws IOException {
    slowBackend = stub();
    slowBackend.createContext(
        "/api/slow", exchange -> answerAfter(exchange, Duration.ofSeconds(3)));
    slowBackend.createContext("/api/stream", ProxyFastFailTest::streamPastTheTimeout);
    slowBackend.createContext("/api/hung-body", ProxyFastFailTest::headersThenNothing);
    slowBackend.createContext("/api/stalled-body", ProxyFastFailTest::partialBodyThenNothing);
    slowBackend.createContext("/api/silent-stream", ProxyFastFailTest::oneFrameThenNothing);
    failingBackend = stub();
    failingBackend.createContext(
        "/",
        exchange -> {
          failingCalls.incrementAndGet();
          answer(exchange, 503, "<html>backend down</html>");
        });
    recoveringBackend = stub();
    recoveringBackend.createContext(
        "/",
        exchange -> {
          recoveringCalls.incrementAndGet();
          answer(exchange, recovered.get() ? 200 : 503, "{\"from\":\"backend\"}");
        });
  }

  @AfterAll
  static void stopBackends() {
    slowBackend.stop(0);
    failingBackend.stop(0);
    recoveringBackend.stop(0);
  }

  @DynamicPropertySource
  static void routes(DynamicPropertyRegistry registry) {
    route(registry, 0, "/", slowBackend);
    route(registry, 1, "/api/failing", failingBackend);
    route(registry, 2, "/api/recovering", recoveringBackend);
  }

  @Test
  @DisplayName(
      "A backend that does not answer in time gets a 503 BACKEND_TIMEOUT with Retry-After, inside the timeout")
  void slowBackendIsATimeout() throws Exception {
    long started = System.nanoTime();
    HttpResponse<String> response = get("/api/slow/v1/anything");
    Duration took = Duration.ofNanos(System.nanoTime() - started);

    assertThat(response.statusCode()).isEqualTo(503);
    assertThat(took).isLessThan(RESPONSE_TIMEOUT.plusMillis(800));
    assertThat(response.headers().firstValue("Retry-After")).contains("7");
    assertThat(response.headers().firstValue("Content-Type"))
        .hasValueSatisfying(type -> assertThat(type).startsWith("application/problem+json"));
    assertThat(response.body())
        .contains("\"status\":503")
        .contains("\"code\":\"BACKEND_TIMEOUT\"")
        .contains("\"retryAfterSeconds\":7");
  }

  @Test
  @DisplayName("The response timeout bounds the wait for the headers, never an open stream")
  void openStreamOutlivesTheResponseTimeout() throws Exception {
    HttpResponse<String> response = get("/api/stream/v1/jobs/stream");

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(response.body()).contains("data: 1").contains("data: 4");
  }

  @Test
  @DisplayName(
      "A REST backend that sends its headers then hangs gets a 503 BACKEND_TIMEOUT at the read timeout")
  void hungRestBodyIsATimeout() throws Exception {
    long started = System.nanoTime();
    HttpResponse<String> response = get("/api/hung-body/v1/anything");
    Duration took = Duration.ofNanos(System.nanoTime() - started);

    assertThat(response.statusCode()).isEqualTo(503);
    assertThat(response.body()).contains("\"code\":\"BACKEND_TIMEOUT\"");
    assertThat(took).isLessThan(Duration.ofSeconds(3));
  }

  @Test
  @DisplayName(
      "A REST body that stalls half-way is cut at the read timeout, never passed for complete")
  void stalledRestBodyIsCut() {
    long started = System.nanoTime();

    assertThatThrownBy(() -> get("/api/stalled-body/v1/anything")).isInstanceOf(IOException.class);

    assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofSeconds(3));
  }

  @Test
  @DisplayName(
      "A stream whose peer goes silent is closed at the stream idle time, frames already sent kept")
  void silentStreamIsClosed() throws Exception {
    long started = System.nanoTime();
    StringBuilder received = new StringBuilder();
    HttpResponse<java.io.InputStream> response =
        client.send(
            HttpRequest.newBuilder(
                    URI.create("http://127.0.0.1:" + edgePort + "/api/silent-stream/v1/events"))
                .GET()
                .build(),
            HttpResponse.BodyHandlers.ofInputStream());
    try (java.io.InputStream body = response.body()) {
      byte[] chunk = new byte[256];
      int read;
      while ((read = body.read(chunk)) != -1) {
        received.append(new String(chunk, 0, read, StandardCharsets.UTF_8));
      }
    } catch (IOException cut) {
      // The edge ends the connection abnormally: the client learns the stream did not complete.
    }

    assertThat(received.toString()).contains("data: hello");
    assertThat(Duration.ofNanos(System.nanoTime() - started))
        .isBetween(Duration.ofMillis(700), Duration.ofSeconds(3));
  }

  @Test
  @DisplayName(
      "A query with a character outside RFC 3986 is a clean 400 QUERY_NOT_NORMAL, never a 500")
  void unencodedQueryIsA400() throws Exception {
    for (String query : new String[] {"q=a|b", "q=%zz", "q=a^b"}) {
      String reply = rawGet("/api/slow/v1/items?" + query);

      assertThat(reply).startsWith("HTTP/1.1 400");
    }
  }

  @Test
  @DisplayName(
      "After the failures the breaker opens: the next call is a 503 BACKEND_UNAVAILABLE that never reaches the backend")
  void openBreakerRejectsWithoutCallingTheBackend() throws Exception {
    for (int call = 0; call < 3; call++) {
      HttpResponse<String> failed = get("/api/failing/v1/anything");
      assertThat(failed.statusCode()).isEqualTo(503);
    }
    assertThat(failingCalls).hasValue(3);

    HttpResponse<String> rejected = get("/api/failing/v1/anything");

    assertThat(failingCalls).hasValue(3);
    assertThat(rejected.statusCode()).isEqualTo(503);
    assertThat(rejected.headers().firstValue("Retry-After")).contains("1");
    assertThat(rejected.body())
        .contains("\"code\":\"BACKEND_UNAVAILABLE\"")
        .doesNotContain("backend down");
    String backend = "127.0.0.1:" + failingBackend.getAddress().getPort();
    assertThat(meters.get("edge.backend.rejections").tag("backend", backend).counter().count())
        .isEqualTo(1.0);
    assertThat(
            meters
                .get("edge.backend.breaker.state")
                .tags("backend", backend, "state", "open")
                .gauge()
                .value())
        .isEqualTo(1.0);
  }

  @Test
  @DisplayName("After the open duration a half-open probe that succeeds closes the breaker")
  void halfOpenProbeClosesTheBreaker() throws Exception {
    for (int call = 0; call < 3; call++) {
      get("/api/recovering/v1/anything");
    }
    assertThat(get("/api/recovering/v1/anything").body()).contains("BACKEND_UNAVAILABLE");
    assertThat(recoveringCalls).hasValue(3);
    recovered.set(true);

    await()
        .atMost(Duration.ofSeconds(3))
        .pollInterval(Duration.ofMillis(100))
        .until(() -> get("/api/recovering/v1/anything").statusCode() == 200);

    assertThat(recoveringCalls).hasValue(4);
    assertThat(get("/api/recovering/v1/anything").statusCode()).isEqualTo(200);
    assertThat(recoveringCalls).hasValue(5);
    String backend = "127.0.0.1:" + recoveringBackend.getAddress().getPort();
    assertThat(
            meters
                .get("edge.backend.breaker.state")
                .tags("backend", backend, "state", "closed")
                .gauge()
                .value())
        .isEqualTo(1.0);
  }

  private HttpResponse<String> get(String path) throws IOException, InterruptedException {
    return client.send(
        HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + edgePort + path)).GET().build(),
        HttpResponse.BodyHandlers.ofString());
  }

  /** One raw request: the JDK client would refuse to send an unencoded query at all. */
  private String rawGet(String target) throws IOException {
    try (Socket socket = new Socket("127.0.0.1", edgePort)) {
      socket.setSoTimeout(5000);
      socket
          .getOutputStream()
          .write(
              ("GET " + target + " HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
                  .getBytes(StandardCharsets.US_ASCII));
      return new String(socket.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
    }
  }

  private static HttpServer stub() throws IOException {
    HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
    server.start();
    return server;
  }

  private static void route(
      DynamicPropertyRegistry registry, int index, String prefix, HttpServer backend) {
    registry.add(ROUTES + "[" + index + "].path-prefix", () -> prefix);
    registry.add(
        ROUTES + "[" + index + "].target",
        () -> "http://127.0.0.1:" + backend.getAddress().getPort());
  }

  private static void answerAfter(HttpExchange exchange, Duration delay) throws IOException {
    // The backend's own latency: the stub thread parks, the test itself never waits on a timer.
    LockSupport.parkNanos(delay.toNanos());
    answer(exchange, 200, "late");
  }

  private static void answer(HttpExchange exchange, int status, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    exchange.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = exchange.getResponseBody()) {
      out.write(bytes);
    }
  }

  /** Headers at once, then four frames over about twice the response timeout. */
  private static void streamPastTheTimeout(HttpExchange exchange) throws IOException {
    exchange.getResponseHeaders().add("Content-Type", "text/event-stream");
    exchange.sendResponseHeaders(200, 0);
    try (OutputStream out = exchange.getResponseBody()) {
      for (int frame = 1; frame <= 4; frame++) {
        out.write(("data: " + frame + "\n\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
        LockSupport.parkNanos(Duration.ofMillis(250).toNanos());
      }
    }
  }

  /** Headers promising a body that never comes. */
  private static void headersThenNothing(HttpExchange exchange) throws IOException {
    exchange.sendResponseHeaders(200, 10);
    LockSupport.parkNanos(Duration.ofSeconds(5).toNanos());
    exchange.close();
  }

  /** Five bytes of a hundred, then silence. */
  private static void partialBodyThenNothing(HttpExchange exchange) throws IOException {
    exchange.sendResponseHeaders(200, 100);
    exchange.getResponseBody().write("hello".getBytes(StandardCharsets.UTF_8));
    exchange.getResponseBody().flush();
    LockSupport.parkNanos(Duration.ofSeconds(5).toNanos());
    exchange.close();
  }

  /** One SSE frame, then a peer that neither sends nor closes. */
  private static void oneFrameThenNothing(HttpExchange exchange) throws IOException {
    exchange.getResponseHeaders().add("Content-Type", "text/event-stream");
    exchange.sendResponseHeaders(200, 0);
    exchange.getResponseBody().write("data: hello\n\n".getBytes(StandardCharsets.UTF_8));
    exchange.getResponseBody().flush();
    LockSupport.parkNanos(Duration.ofSeconds(5).toNanos());
    exchange.close();
  }
}
