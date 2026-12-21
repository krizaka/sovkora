package com.krizaka.sovkora.studio.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class DispatchStallPropertiesTest {

  @Test
  @DisplayName("a timeout and a batch inside the bounds are kept")
  void keepsValuesInsideTheBounds() {
    DispatchStallProperties properties = new DispatchStallProperties(Duration.ofMinutes(5), 50);

    assertThat(properties.timeout()).isEqualTo(Duration.ofMinutes(5));
    assertThat(properties.batchSize()).isEqualTo(50);
  }

  @Test
  @DisplayName("a timeout under the floor or over the ceiling is refused")
  void refusesATimeoutOutsideTheBounds() {
    Duration tooShort = Duration.ofSeconds(5);
    Duration tooLong = Duration.ofHours(2);
    assertThatThrownBy(() -> new DispatchStallProperties(tooShort, 50))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new DispatchStallProperties(tooLong, 50))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  @DisplayName("an empty or unbounded batch is refused")
  void refusesABatchOutsideTheBounds() {
    Duration timeout = Duration.ofMinutes(5);
    assertThatThrownBy(() -> new DispatchStallProperties(timeout, 0))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new DispatchStallProperties(timeout, 501))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
