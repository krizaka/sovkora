package com.krizaka.sovkora.edge.infrastructure.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class BodyIdleGuardTest {

  private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
  private final BodyIdleGuard guard =
      new BodyIdleGuard(Duration.ofMillis(200), Duration.ofSeconds(30), scheduler);

  @AfterEach
  void stop() {
    scheduler.shutdownNow();
  }

  /**
   * A body that sends nothing and ends only when it is closed — a hung or silently dropped peer.
   */
  private static final class SilentBody extends InputStream {
    private final CountDownLatch closed = new CountDownLatch(1);

    @Override
    public int read() throws IOException {
      return await();
    }

    @Override
    public int read(byte[] buffer, int offset, int length) throws IOException {
      return await();
    }

    private int await() throws IOException {
      try {
        closed.await();
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      }
      throw new IOException("closed");
    }

    @Override
    public void close() {
      closed.countDown();
    }
  }

  @Test
  @DisplayName("a read that gets no byte within the idle time fails as a timeout")
  void aSilentBodyTimesOut() {
    InputStream guarded = guard.guard(new SilentBody(), false);

    assertThatThrownBy(() -> guarded.read(new byte[8], 0, 8))
        .isInstanceOf(HttpTimeoutException.class)
        .isInstanceOf(BodyIdleGuard.IdleTimeoutException.class);
  }

  @Test
  @DisplayName("a streaming body gets the longer idle time, a REST body the shorter one")
  void streamingBodyHasItsOwnIdleTime() {
    assertThat(guard.idleFor(true)).isEqualTo(Duration.ofSeconds(30));
    assertThat(guard.idleFor(false)).isEqualTo(Duration.ofMillis(200));
  }

  @Test
  @DisplayName("a body that keeps answering is never cut, and its bytes pass through")
  void aFlowingBodyIsNotCut() throws IOException {
    InputStream guarded = guard.guard(new ByteArrayInputStream("hello".getBytes()), false);

    assertThat(guarded.readAllBytes()).isEqualTo("hello".getBytes());
  }
}
