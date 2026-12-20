package com.krizaka.sovkora.engine.interceptors.governance;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.krizaka.sovkora.engine.core.domain.ports.outbound.PersonalInformationMasker.MaskedText;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

/**
 * The corpus is written here as cases: checksum identifiers, declared subjects and false friends.
 * It moves to {@code evals/datasets/} when the evals harness exists (krizaka-internal#4976).
 */
class RuleBasedPersonalInformationMaskerAdapterTest {

  /** The share of false-friend cases the masker may mask. Written before measuring. */
  private static final double FALSE_FRIEND_THRESHOLD = 0.10;

  private static final Path MEASUREMENTS =
      Path.of("../../docs/measurements/personal-information-masker.md");
  private static final String WRITE_PROPERTY = "sovkora.measurements.write";

  private record Case(String text, String value) {}

  private static final List<Case> CHECKSUM_CASES =
      List.of(
          new Case("Pay with 4111 1111 1111 1111 today", "4111 1111 1111 1111"),
          new Case("card 5500005555555559.", "5500005555555559"),
          new Case("amex 3782-822463-10005 expires soon", "3782-822463-10005"),
          new Case("NAS 046 454 286 on file", "046 454 286"),
          new Case("SIN: 130-692-544", "130-692-544"),
          new Case("sin 046454286", "046454286"),
          new Case("Date 2024-01-15 then 4111 1111 1111 1111", "4111 1111 1111 1111"),
          new Case("IBAN GB82 WEST 1234 5698 7654 32 please", "GB82 WEST 1234 5698 7654 32"),
          new Case("virement FR1420041010050500013M02606", "FR1420041010050500013M02606"),
          new Case("DE89370400440532013000", "DE89370400440532013000"));

  private static final List<Case> SUBJECT_CASES =
      List.of(
          new Case("Maria Tremblay called yesterday", "Maria Tremblay"),
          new Case("maria tremblay called", "maria tremblay"),
          new Case("María TREMBLAY called", "María TREMBLAY"),
          new Case("Ask about Rue des Érables 12", "Rue des Érables"));

  private static final List<String> DECLARED = List.of("Maria Tremblay", "Rue des Erables");

  private static final List<String> FALSE_FRIENDS =
      List.of(
          "card 4111 1111 1111 1112",
          "order 123 456 789",
          "phone 514-555-0199",
          "date 2024-01-15 invoice 20240115",
          "version 1.2.3 build 20240115",
          "iban GB82 WEST 1234 5698 7654 33",
          "tracking 1234567890123456",
          "zip H2X 1Y4 and 2 000 000 units",
          "Maria and Tremblay are common names",
          "Erables street");

  private final RuleBasedPersonalInformationMaskerAdapter masker =
      new RuleBasedPersonalInformationMaskerAdapter();

  @Test
  @DisplayName("every checksum identifier and every declared subject is masked (100% recall)")
  void masksEveryCorpusValue() {
    List<Case> all = new ArrayList<>(CHECKSUM_CASES);
    all.addAll(SUBJECT_CASES);
    List<String> missed = new ArrayList<>();
    for (Case c : all) {
      MaskedText masked = masker.mask("t-recall", c.text(), DECLARED);
      if (masked.text().contains(c.value()) || masked.tokens().isEmpty()) {
        missed.add(c.text());
      }
    }
    assertThat(missed).as("cases not masked").isEmpty();
  }

  @Test
  @DisplayName("masked text unmasks back to the original inside the turn")
  void roundTrips() {
    for (Case c : CHECKSUM_CASES) {
      MaskedText masked = masker.mask("t-round", c.text(), DECLARED);
      assertThat(masker.unmask("t-round", masked.text())).isEqualTo(c.text());
    }
  }

  @Test
  @DisplayName("false friends are masked no more than the written threshold")
  void leavesFalseFriendsAlone() {
    long masked =
        FALSE_FRIENDS.stream()
            .filter(t -> !masker.mask("t-false", t, DECLARED).tokens().isEmpty())
            .count();
    assertThat((double) masked / FALSE_FRIENDS.size()).isLessThanOrEqualTo(FALSE_FRIEND_THRESHOLD);
  }

  @Test
  @DisplayName("no masked value appears in any log line")
  void neverLogsAValue() {
    Logger root = (Logger) LoggerFactory.getLogger(Logger.ROOT_LOGGER_NAME);
    Level before = root.getLevel();
    ListAppender<ILoggingEvent> appender = new ListAppender<>();
    appender.start();
    root.setLevel(Level.TRACE);
    root.addAppender(appender);
    try {
      List<Case> all = new ArrayList<>(CHECKSUM_CASES);
      all.addAll(SUBJECT_CASES);
      for (Case c : all) {
        MaskedText masked = masker.mask("t-log", c.text(), DECLARED);
        masker.unmask("t-log", masked.text());
      }
      masker.endTurn("t-log");
    } finally {
      root.detachAppender(appender);
      root.setLevel(before);
    }
    assertThat(appender.list).as("the masker logs its work, without values").isNotEmpty();
    String logged =
        appender.list.stream()
            .map(ILoggingEvent::getFormattedMessage)
            .reduce("", (a, b) -> a + "\n" + b);
    for (Case c : CHECKSUM_CASES) {
      assertThat(logged).doesNotContain(c.value());
    }
    for (Case c : SUBJECT_CASES) {
      assertThat(logged).doesNotContainIgnoringCase(c.value());
    }
  }

  @Test
  @DisplayName("a turn's vault is emptied at its end and an earlier turn's token does not unmask")
  void vaultDiesWithTheTurn() {
    String text = "card 4111 1111 1111 1111";
    MaskedText masked = masker.mask("turn-1", text, List.of());
    assertThat(masker.unmask("turn-1", masked.text())).isEqualTo(text);

    masker.endTurn("turn-1");
    assertThat(masker.unmask("turn-1", masked.text())).isEqualTo(masked.text());

    MaskedText next = masker.mask("turn-1", "card 5500005555555559", List.of());
    assertThat(masker.unmask("turn-1", masked.text()))
        .as("an earlier turn's token, even under a reused id")
        .isEqualTo(masked.text());
    assertThat(next.tokens()).isNotEmpty();
    assertThat(masker.unmask("turn-2", next.text())).isEqualTo(next.text());
  }

  @Test
  @DisplayName("the same value gets the same token inside a turn")
  void sameValueSameToken() {
    MaskedText masked =
        masker.mask("t-same", "4111 1111 1111 1111 and again 4111 1111 1111 1111", List.of());
    assertThat(masked.tokens()).hasSize(1);
  }

  @Test
  @DisplayName("p95 on 2,000 and 60,000 characters is measured and published")
  void publishesMeasurements() throws IOException {
    double p95Small = p95Millis(2_000);
    double p95Large = p95Millis(60_000);
    assertThat(p95Small).isPositive();
    assertThat(p95Large).isPositive().isLessThan(2_000);

    String table =
        "| Characters | p95 (ms) |%n|---|---|%n| 2,000 | %.3f |%n| 60,000 | %.3f |%n"
            .formatted(p95Small, p95Large);
    if (System.getProperty(WRITE_PROPERTY) != null) {
      Files.writeString(MEASUREMENTS, document(table), StandardCharsets.UTF_8);
    }
    assertThat(MEASUREMENTS).as("the measurement is committed").exists();
    String committed = Files.readString(MEASUREMENTS, StandardCharsets.UTF_8);
    assertThat(committed).contains("| 2,000 | ").contains("| 60,000 | ");
  }

  private double p95Millis(int length) {
    String text = corpusOfLength(length);
    for (int i = 0; i < 30; i++) {
      masker.mask("warm", text, DECLARED);
    }
    List<Double> samples = new ArrayList<>();
    for (int i = 0; i < 100; i++) {
      long start = System.nanoTime();
      masker.mask("measure-" + i, text, DECLARED);
      samples.add((System.nanoTime() - start) / 1_000_000.0);
    }
    Collections.sort(samples);
    return samples.get((int) Math.ceil(samples.size() * 0.95) - 1);
  }

  private static String corpusOfLength(int length) {
    String unit =
        "Maria Tremblay paid with 4111 1111 1111 1111, SIN 046 454 286, ref 2024-01-15 and order"
            + " 123 456 789. IBAN GB82 WEST 1234 5698 7654 32 is on file. ";
    StringBuilder sb = new StringBuilder(length + unit.length());
    while (sb.length() < length) {
      sb.append(unit);
    }
    return sb.substring(0, length);
  }

  private static String document(String table) {
    return """
        ---
        title: "PersonalInformationMasker — latency"
        description: "Measured p95 of the rule-based personal information masker on 2,000 and 60,000 characters."
        category: Measurement
        order: 2
        ---

        # PersonalInformationMasker — latency

        The p95 of `RuleBasedPersonalInformationMaskerAdapter.mask` over 100 runs after 30 warm-up
        runs, on a text dense with identifiers (a card, a SIN, an IBAN and a declared subject every
        ~130 characters), in one JVM on the developer machine. Regenerate with
        `./mvnw test -pl engine/sovkora-engine-interceptors -Dtest=RuleBasedPersonalInformationMaskerAdapterTest -Dsovkora.measurements.write=true`.

        %s
        The test fails when the file is absent or lacks these two rows, and when the 60,000-character
        p95 reaches 2 s.
        """
        .formatted(table);
  }
}
