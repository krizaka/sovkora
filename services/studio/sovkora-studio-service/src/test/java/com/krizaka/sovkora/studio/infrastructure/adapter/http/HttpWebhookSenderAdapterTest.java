package com.krizaka.sovkora.studio.infrastructure.adapter.http;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.InetAddress;
import java.time.Duration;
import java.util.Iterator;
import java.util.List;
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
    Iterator<InetAddress[]> answers =
        List.of(address(8, 8, 8, 8), address(127, 0, 0, 1)).iterator();
    HttpWebhookSenderAdapter adapter = new HttpWebhookSenderAdapter(host -> answers.next());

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

    assertThatThrownBy(() -> adapter.post("https:///in", Map.of(), "{}", Duration.ofSeconds(1)))
        .isInstanceOf(java.io.IOException.class)
        .hasMessageContaining("needs a host");
  }

  @Test
  void thePolicyStaysTheOneJudgeOfAnAddressWithoutAHost() {
    HttpWebhookSenderAdapter adapter =
        new HttpWebhookSenderAdapter(
            host -> {
              throw new AssertionError("must not resolve");
            });

    assertThatThrownBy(() -> adapter.post("http:///in", Map.of(), "{}", Duration.ofSeconds(1)))
        .isInstanceOf(java.io.IOException.class)
        .hasMessage("a webhook address must be https");
  }
}
