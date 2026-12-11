package com.krizaka.sovkora.edge.infrastructure.config;

import com.krizaka.sovkora.edge.infrastructure.support.BodyIdleGuard;
import java.net.http.HttpClient;
import java.time.Clock;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Outbound HTTP client of the streaming proxy: {@link RestClient} over the Spring-managed JDK
 * {@link HttpClient} factory (AGENTS.md §4 — RestClient only, no hand-rolled HTTP client).
 *
 * <p>Both timeouts come from {@code sovkora.edge.backend.timeouts} (krizaka-internal#2132): the
 * connect, and the wait for the response headers. The body is not cut by a fixed read time: SSE
 * streams (chat tokens, job progress) stay open for the whole interaction, a parked virtual thread
 * per open stream being the §4 concurrency model. It is cut by idleness instead ({@link
 * BodyIdleGuard}, krizaka-internal#710): a REST body silent for {@code timeouts.read}, a streaming
 * body silent for {@code timeouts.stream-idle}. A backend that refuses or does not answer in time
 * is a coded 503 at the proxy.
 */
@Configuration
class ProxyClientConfig {

  @Bean
  RestClient proxyRestClient(EdgeBackendProperties backend) {
    HttpClient httpClient =
        HttpClient.newBuilder().connectTimeout(backend.timeouts().connect()).build();
    JdkClientHttpRequestFactory requestFactory =
        new JdkClientHttpRequestFactory(
            new ResponseTimeoutHttpClient(httpClient, backend.timeouts().response()));
    return RestClient.builder().requestFactory(requestFactory).build();
  }

  /** Watches the response bodies for silence; one daemon thread, a check per open body. */
  @Bean(destroyMethod = "shutdownNow")
  ScheduledExecutorService bodyIdleScheduler() {
    return Executors.newSingleThreadScheduledExecutor(
        task -> {
          Thread thread = new Thread(task, "edge-body-idle");
          thread.setDaemon(true);
          return thread;
        });
  }

  @Bean
  BodyIdleGuard bodyIdleGuard(
      EdgeBackendProperties backend, ScheduledExecutorService bodyIdleScheduler) {
    return new BodyIdleGuard(
        backend.timeouts().read(), backend.timeouts().streamIdle(), bodyIdleScheduler);
  }

  /** The edge's clock: when a backend's circuit opened, and so its Retry-After. */
  @Bean
  Clock edgeClock() {
    return Clock.systemUTC();
  }
}
