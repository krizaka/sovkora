package com.krizaka.sovkora.engine.interceptors.governance;

import com.krizaka.sovkora.engine.core.domain.ports.outbound.PersonalInformationMasker;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Rule-based {@link PersonalInformationMasker}: checksum identifiers are recognised by their
 * checksum (a number that fails it is not masked), declared subjects as declared, with case and
 * accents folded and on word boundaries.
 *
 * <p>The vault of a turn lives in memory until {@link #endTurn(String)}. Each vault has its own
 * nonce inside every placeholder, so a token of an earlier turn names no value of a later one, even
 * under a reused turn id. Values are never logged: a log line carries counts only.
 */
public final class RuleBasedPersonalInformationMaskerAdapter implements PersonalInformationMasker {

  private static final Logger log =
      LoggerFactory.getLogger(RuleBasedPersonalInformationMaskerAdapter.class);

  private static final int SIN_DIGITS = 9;
  private static final int CARD_MIN_DIGITS = 13;
  private static final int CARD_MAX_DIGITS = 19;
  private static final int MAX_GROUPS = 6;
  private static final int IBAN_MIN = 15;
  private static final int IBAN_MAX = 34;

  private static final Pattern DIGIT_GROUP = Pattern.compile("\\d++");
  private static final Pattern IBAN_CANDIDATE =
      Pattern.compile("\\b[A-Z]{2}\\d{2}(?: ?+[A-Z0-9]{4}){2,7}+(?: ?+[A-Z0-9]{1,3})?+\\b");

  private final Map<String, Vault> vaults = new ConcurrentHashMap<>();

  private record Span(int start, int end, Kind kind) {}

  /** What one turn masked; holds the values, has no {@code toString}. */
  private static final class Vault {
    private final String nonce = UUID.randomUUID().toString().substring(0, 8);
    private final Map<String, String> placeholderByValue = new LinkedHashMap<>();
    private final Map<String, String> valueByPlaceholder = new LinkedHashMap<>();

    synchronized String placeholderFor(Kind kind, String value) {
      String key = kind + "\u0000" + value;
      String known = placeholderByValue.get(key);
      if (known != null) {
        return known;
      }
      String placeholder = "[" + kind + "_" + nonce + "_" + (placeholderByValue.size() + 1) + "]";
      placeholderByValue.put(key, placeholder);
      valueByPlaceholder.put(placeholder, value);
      return placeholder;
    }

    synchronized String restore(String text) {
      String result = text;
      for (Map.Entry<String, String> e : valueByPlaceholder.entrySet()) {
        result = result.replace(e.getKey(), e.getValue());
      }
      return result;
    }
  }

  @Override
  public MaskedText mask(String turnId, String text, Collection<String> declaredSubjects) {
    TreeMap<Integer, Span> spans = new TreeMap<>();
    findIbans(text, spans);
    findDigitIdentifiers(text, spans);
    findSubjects(text, declaredSubjects, spans);

    Vault vault = vaults.computeIfAbsent(turnId, id -> new Vault());
    StringBuilder out = new StringBuilder(text.length());
    List<Token> tokens = new ArrayList<>();
    int cursor = 0;
    for (Span span : spans.values()) {
      out.append(text, cursor, span.start());
      String placeholder =
          vault.placeholderFor(span.kind(), text.substring(span.start(), span.end()));
      out.append(placeholder);
      Token token = new Token(placeholder, span.kind());
      if (!tokens.contains(token)) {
        tokens.add(token);
      }
      cursor = span.end();
    }
    out.append(text, cursor, text.length());
    log.debug("masked {} spans into {} tokens", spans.size(), tokens.size());
    return new MaskedText(out.toString(), tokens);
  }

  @Override
  public String unmask(String turnId, String text) {
    Vault vault = vaults.get(turnId);
    return vault == null ? text : vault.restore(text);
  }

  @Override
  public void endTurn(String turnId) {
    boolean had = vaults.remove(turnId) != null;
    log.debug("turn vault emptied (had values: {})", had);
  }

  private static void findIbans(String text, TreeMap<Integer, Span> spans) {
    Matcher m = IBAN_CANDIDATE.matcher(text);
    while (m.find()) {
      String compact = m.group().replace(" ", "");
      if (compact.length() >= IBAN_MIN
          && compact.length() <= IBAN_MAX
          && ibanChecksumHolds(compact)) {
        accept(spans, new Span(m.start(), m.end(), Kind.IBAN));
      }
    }
  }

  /** ISO 13616: move the first four characters to the end, letters become 10..35, mod 97 is 1. */
  private static boolean ibanChecksumHolds(String iban) {
    String rearranged = iban.substring(4) + iban.substring(0, 4);
    int remainder = 0;
    for (int i = 0; i < rearranged.length(); i++) {
      int value = Character.digit(rearranged.charAt(i), 36);
      remainder = (value > 9) ? ((remainder * 100 + value) % 97) : ((remainder * 10 + value) % 97);
    }
    return remainder == 1;
  }

  /**
   * Digit groups joined by one space or hyphen are tried as a window, longest first: a date before
   * a card number must not hide the card.
   */
  private static void findDigitIdentifiers(String text, TreeMap<Integer, Span> spans) {
    List<int[]> groups = new ArrayList<>();
    Matcher m = DIGIT_GROUP.matcher(text);
    while (m.find()) {
      groups.add(new int[] {m.start(), m.end()});
    }
    int i = 0;
    while (i < groups.size()) {
      int matchedTo = matchWindowAt(text, groups, i, spans);
      i = (matchedTo < 0) ? (i + 1) : (matchedTo + 1);
    }
  }

  private static int matchWindowAt(
      String text, List<int[]> groups, int first, TreeMap<Integer, Span> spans) {
    int last = Math.min(first + MAX_GROUPS - 1, groups.size() - 1);
    int reach = first;
    int digits = groups.get(first)[1] - groups.get(first)[0];
    int[] ends = new int[last - first + 1];
    int[] counts = new int[last - first + 1];
    ends[0] = groups.get(first)[1];
    counts[0] = digits;
    while (reach < last && joinable(text, groups.get(reach), groups.get(reach + 1))) {
      reach++;
      digits += groups.get(reach)[1] - groups.get(reach)[0];
      ends[reach - first] = groups.get(reach)[1];
      counts[reach - first] = digits;
      if (digits > CARD_MAX_DIGITS) {
        break;
      }
    }
    for (int j = reach; j >= first; j--) {
      int start = groups.get(first)[0];
      Kind kind = kindOf(text, start, ends[j - first], counts[j - first]);
      if (kind != null && accept(spans, new Span(start, ends[j - first], kind))) {
        return j;
      }
    }
    return -1;
  }

  private static boolean joinable(String text, int[] left, int[] right) {
    if (right[0] - left[1] != 1) {
      return false;
    }
    char sep = text.charAt(left[1]);
    return sep == ' ' || sep == '-';
  }

  private static Kind kindOf(String text, int start, int end, int digitCount) {
    if (digitCount != SIN_DIGITS
        && (digitCount < CARD_MIN_DIGITS || digitCount > CARD_MAX_DIGITS)) {
      return null;
    }
    String digits = text.substring(start, end).replaceAll("\\D", "");
    if (!luhnHolds(digits)) {
      return null;
    }
    return digitCount == SIN_DIGITS ? Kind.SIN : Kind.CARD;
  }

  private static boolean luhnHolds(String digits) {
    int sum = 0;
    boolean doubled = false;
    for (int i = digits.length() - 1; i >= 0; i--) {
      int d = digits.charAt(i) - '0';
      if (doubled) {
        d *= 2;
        if (d > 9) {
          d -= 9;
        }
      }
      sum += d;
      doubled = !doubled;
    }
    return sum % 10 == 0;
  }

  private static void findSubjects(
      String text, Collection<String> subjects, TreeMap<Integer, Span> spans) {
    if (subjects.isEmpty()) {
      return;
    }
    String haystack = fold(text);
    for (String subject : subjects) {
      String needle = fold(subject.strip());
      if (needle.isEmpty()) {
        continue;
      }
      Matcher m =
          Pattern.compile("\\b" + Pattern.quote(needle) + "\\b", Pattern.UNICODE_CHARACTER_CLASS)
              .matcher(haystack);
      while (m.find()) {
        accept(spans, new Span(m.start(), m.end(), Kind.SUBJECT));
      }
    }
  }

  /**
   * Keeps the span unless it overlaps one already accepted: the first rule to claim a place wins.
   */
  private static boolean accept(TreeMap<Integer, Span> spans, Span span) {
    Map.Entry<Integer, Span> before = spans.floorEntry(span.start());
    if (before != null && before.getValue().end() > span.start()) {
      return false;
    }
    Map.Entry<Integer, Span> after = spans.ceilingEntry(span.start());
    if (after != null && after.getValue().start() < span.end()) {
      return false;
    }
    spans.put(span.start(), span);
    return true;
  }

  /** One char in, one char out (accent stripped, lower-cased), so offsets stay the text's own. */
  private static String fold(String value) {
    StringBuilder out = new StringBuilder(value.length());
    for (int i = 0; i < value.length(); i++) {
      char c = value.charAt(i);
      String decomposed = Normalizer.normalize(String.valueOf(c), Normalizer.Form.NFD);
      out.append(Character.toLowerCase(decomposed.charAt(0)));
    }
    return out.toString();
  }
}
