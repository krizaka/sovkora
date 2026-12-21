package com.krizaka.sovkora.job.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** The lease setting is bounded: a value outside the range stops the boot, it is never clamped. */
class JobLeasePolicyTest {

  @Test
  @DisplayName("a lease under 30s or over 1h is refused")
  void leaseBounds() {
    Duration tooShort = Duration.ofSeconds(29);
    Duration tooLong = Duration.ofSeconds(3601);
    Duration five = Duration.ofSeconds(5);
    Duration thirty = Duration.ofSeconds(30);
    assertThatThrownBy(() -> new JobLeasePolicy(tooShort, five, 1))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("lease");
    assertThatThrownBy(() -> new JobLeasePolicy(tooLong, thirty, 1))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(new JobLeasePolicy(Duration.ofSeconds(30), Duration.ofSeconds(10), 0).lease())
        .isEqualTo(Duration.ofSeconds(30));
    assertThat(new JobLeasePolicy(Duration.ofHours(1), Duration.ofSeconds(30), 0).lease())
        .isEqualTo(Duration.ofHours(1));
  }

  @Test
  @DisplayName(
      "a renewal slower than a third of the lease is refused: one missed beat would fail a live job")
  void renewalBound() {
    Duration lease = Duration.ofSeconds(120);
    Duration tooSlow = Duration.ofSeconds(41);
    assertThatThrownBy(() -> new JobLeasePolicy(lease, tooSlow, 1))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("renew-interval");
    assertThatThrownBy(() -> new JobLeasePolicy(lease, Duration.ZERO, 1))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  @DisplayName("the retry cap is 0 to 5")
  void retryBounds() {
    Duration lease = Duration.ofSeconds(120);
    Duration renew = Duration.ofSeconds(30);
    assertThatThrownBy(() -> new JobLeasePolicy(lease, renew, -1))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("max-retries");
    assertThatThrownBy(() -> new JobLeasePolicy(lease, renew, 6))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(new JobLeasePolicy(Duration.ofSeconds(120), Duration.ofSeconds(30), 5).maxRetries())
        .isEqualTo(5);
    assertThat(new JobLeasePolicy(Duration.ofSeconds(120), Duration.ofSeconds(30), 0).maxRetries())
        .isZero();
  }
}
