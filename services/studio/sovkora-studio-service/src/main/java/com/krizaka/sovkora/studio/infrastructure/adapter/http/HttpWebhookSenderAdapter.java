package com.krizaka.sovkora.studio.infrastructure.adapter.http;

import com.krizaka.sovkora.studio.domain.policy.WebhookTargetPolicy;
import com.krizaka.sovkora.studio.domain.port.WebhookSender;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Sends a webhook with the JDK client: never follows a redirect (a receiver could bounce the call
 * to an address the policy would have refused), checks the target with {@link WebhookTargetPolicy}
 * first, reads no body.
 */
@Component
class HttpWebhookSenderAdapter implements WebhookSender {

  private final HttpClient client =
      HttpClient.newBuilder()
          .followRedirects(HttpClient.Redirect.NEVER)
          .connectTimeout(Duration.ofSeconds(5))
          .build();

  private final HostResolver resolver;

  HttpWebhookSenderAdapter() {
    this(InetAddress::getAllByName);
  }

  HttpWebhookSenderAdapter(HostResolver resolver) {
    this.resolver = resolver;
  }

  /** Resolves a host name; the seam that lets a test play a rebinding DNS answer. */
  @FunctionalInterface
  interface HostResolver {
    InetAddress[] resolve(String host) throws IOException;
  }

  @Override
  public int post(String url, Map<String, String> headers, String body, Duration timeout)
      throws IOException {
    URI uri;
    try {
      uri = URI.create(url);
    } catch (IllegalArgumentException malformed) {
      throw new IOException("the webhook address is not a URL", malformed);
    }
    String host = uri.getHost();
    if (host == null) {
      throw new IOException("a webhook address needs a host and no credentials");
    }
    InetAddress[] checked = resolver.resolve(host);
    WebhookTargetPolicy.check(uri, checked);
    // Pin the checked answer: the connection resolves again, so an answer that moved since the
    // check (DNS rebinding to an internal address) is refused here, right before the send.
    if (!sameAddresses(checked, resolver.resolve(host))) {
      throw new IOException("the webhook host answer changed after the check");
    }
    HttpRequest.Builder request =
        HttpRequest.newBuilder(uri)
            .timeout(timeout)
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body));
    headers.forEach(request::header);
    try {
      return client.send(request.build(), HttpResponse.BodyHandlers.discarding()).statusCode();
    } catch (InterruptedException interrupted) {
      Thread.currentThread().interrupt();
      throw new IOException("interrupted while sending the webhook", interrupted);
    }
  }

  private static boolean sameAddresses(InetAddress[] checked, InetAddress[] again) {
    Set<InetAddress> before = new HashSet<>(Arrays.asList(checked));
    return before.containsAll(Arrays.asList(again));
  }
}
