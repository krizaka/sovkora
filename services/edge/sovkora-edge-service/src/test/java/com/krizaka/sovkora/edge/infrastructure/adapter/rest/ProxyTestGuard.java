package com.krizaka.sovkora.edge.infrastructure.adapter.rest;

import com.krizaka.sovkora.edge.infrastructure.support.BodyIdleGuard;
import java.time.Duration;
import java.util.concurrent.Executors;

/** A body guard with generous idle times, for controller tests that do not exercise idleness. */
final class ProxyTestGuard {

  private ProxyTestGuard() {}

  static BodyIdleGuard guard() {
    return new BodyIdleGuard(
        Duration.ofSeconds(30),
        Duration.ofMinutes(5),
        Executors.newSingleThreadScheduledExecutor(
            task -> {
              Thread thread = new Thread(task);
              thread.setDaemon(true);
              return thread;
            }));
  }
}
