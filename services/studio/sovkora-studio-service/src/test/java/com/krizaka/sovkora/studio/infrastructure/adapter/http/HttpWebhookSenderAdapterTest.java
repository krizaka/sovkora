package com.krizaka.sovkora.studio.infrastructure.adapter.http;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.InetAddress;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import org.junit.jupiter.api.Test;

class HttpWebhookSenderAdapterTest {

  private static InetAddress[] address(int a, int b, int c, int d)
      throws java.net.UnknownHostException {
    return new InetAddress[] {
      InetAddress.getByAddress(new byte[] {(byte) a, (byte) b, (byte) c, (byte) d})
    };
  }

  @Test
  void aHostThatRebindsToAPrivateAddressAfterTheCheckIsRefused() throws Exception {
    Deque<InetAddress[]> answers = new ArrayDeque<>();
    answers.add(address(8, 8, 8, 8));
    answers.add(address(127, 0, 0, 1));
    HttpWebhookSenderAdapter adapter = new HttpWebhookSenderAdapter(host -> answers.remove());

    assertThatThrownBy(
            () ->
                adapter.post(
                    "https://hooks.example.test/in", Map.of(), "{}", Duration.ofSeconds(1)))
        .isInstanceOf(java.io.IOException.class)
        .hasMessageContaining("changed");
  }

  @Test
  void aPrivateAnswerIsRefusedByThePolicyBeforeAnyConnection() throws Exception {
    HttpWebhookSenderAdapter adapter = new HttpWebhookSenderAdapter(host -> address(10, 0, 0, 5));

    assertThatThrownBy(
            () ->
                adapter.post(
                    "https://hooks.example.test/in", Map.of(), "{}", Duration.ofSeconds(1)))
        .isInstanceOf(java.io.IOException.class)
        .hasMessageContaining("non-public");
  }

  @Test
  void anAddressWithoutAHostIsRefusedBeforeAnyResolution() {
    HttpWebhookSenderAdapter adapter =
        new HttpWebhookSenderAdapter(
            host -> {
              throw new AssertionError("must not resolve");
            });

    assertThatThrownBy(
            () -> adapter.post("https:///in", Map.of(), "{}", Duration.ofSeconds(1)))
        .isInstanceOf(java.io.IOException.class)
        .hasMessageContaining("needs a host");
  }
}
