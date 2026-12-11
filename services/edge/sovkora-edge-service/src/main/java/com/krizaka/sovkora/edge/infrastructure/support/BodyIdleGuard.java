package com.krizaka.sovkora.edge.infrastructure.support;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Idle detection on a response body (krizaka-internal#710). The JDK client bounds the wait for the
 * headers and nothing after: a backend that hangs mid-body, or a stream whose peer vanished without
 * a FIN, would hold a connection and a parked thread forever.
 *
 * <p>The guard cuts a body when one {@code read} gets no byte within the idle time. Only time spent
 * waiting on the backend counts: a slow client that makes the proxy wait on its own write never
 * trips it. A REST body gets the short {@code read} time; a streaming body (SSE, NDJSON), which may
 * be silent between tokens, the longer {@code streamIdle} time. A flowing body is never cut,
 * however long it lasts.
 */
public final class BodyIdleGuard {

  private static final Logger logger = LoggerFactory.getLogger(BodyIdleGuard.class);

  private static final long MIN_CHECK_MILLIS = 10;

  private final Duration read;
  private final Duration streamIdle;
  private final ScheduledExecutorService scheduler;

  public BodyIdleGuard(Duration read, Duration streamIdle, ScheduledExecutorService scheduler) {
    this.read = read;
    this.streamIdle = streamIdle;
    this.scheduler = scheduler;
  }

  /** The idle time that applies to a streaming body or to a REST one. */
  public Duration idleFor(boolean streaming) {
    return streaming ? streamIdle : read;
  }

  /** Wraps a response body; closing the wrapper stops its watch. */
  public InputStream guard(InputStream body, boolean streaming) {
    return new IdleWatchedStream(body, idleFor(streaming), scheduler);
  }

  /** A body that stayed silent for longer than its idle time. */
  public static final class IdleTimeoutException extends HttpTimeoutException {
    private static final long serialVersionUID = 1L;

    IdleTimeoutException(Duration idle) {
      super("no byte from the backend for " + idle);
    }
  }

  private static final class IdleWatchedStream extends FilterInputStream {

    private final Duration idle;
    private final ScheduledFuture<?> watch;

    /** When the pending read began, or {@code 0} while no read waits on the backend. */
    private volatile long readingSince;

    private volatile boolean timedOut;

    IdleWatchedStream(InputStream in, Duration idle, ScheduledExecutorService scheduler) {
      super(in);
      this.idle = idle;
      long check = Math.max(MIN_CHECK_MILLIS, idle.toMillis() / 4);
      this.watch =
          scheduler.scheduleWithFixedDelay(this::check, check, check, TimeUnit.MILLISECONDS);
    }

    private void check() {
      long since = readingSince;
      if (since != 0 && System.nanoTime() - since >= idle.toNanos()) {
        timedOut = true;
        closeQuietly();
      }
    }

    private void closeQuietly() {
      watch.cancel(false);
      try {
        in.close();
      } catch (IOException e) {
        // The point is to unblock the pending read; its own failure is what the caller sees.
        logger.debug("closing an idle backend body failed", e);
      }
    }

    @Override
    public int read() throws IOException {
      byte[] one = new byte[1];
      int count = read(one, 0, 1);
      return count == -1 ? -1 : (one[0] & 0xFF);
    }

    @Override
    public int read(byte[] buffer, int offset, int length) throws IOException {
      readingSince = System.nanoTime();
      try {
        return in.read(buffer, offset, length);
      } catch (IOException e) {
        if (timedOut) {
          IdleTimeoutException timeout = new IdleTimeoutException(idle);
          timeout.addSuppressed(e);
          throw timeout;
        }
        throw e;
      } finally {
        readingSince = 0;
      }
    }

    @Override
    public void close() throws IOException {
      watch.cancel(false);
      super.close();
    }
  }
}
