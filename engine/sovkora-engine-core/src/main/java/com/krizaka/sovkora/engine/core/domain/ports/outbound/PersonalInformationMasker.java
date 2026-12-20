package com.krizaka.sovkora.engine.core.domain.ports.outbound;

import java.util.Collection;
import java.util.List;

/**
 * Port: masks personal information in a text with deterministic rules and hands back reversible
 * tokens, so a prompt can leave the engine without the values and the answer can be unmasked inside
 * the same turn.
 *
 * <p>The vault that maps a token back to its value lives for one turn and is never logged: {@link
 * #endTurn(String)} empties it, and a token of an earlier turn does not unmask afterwards.
 */
public interface PersonalInformationMasker {

  /** The closed set of what a rule recognises. */
  enum Kind {
    /** A payment card number, validated by its Luhn checksum. */
    CARD,
    /** A Canadian social insurance number, validated by its Luhn checksum. */
    SIN,
    /** An IBAN, validated by its mod-97 checksum. */
    IBAN,
    /** A subject the caller declared, matched as declared. */
    SUBJECT
  }

  /**
   * A placeholder that stands for a masked value. It never carries the value.
   *
   * @param placeholder the text that replaced the value
   * @param kind the rule that masked it
   */
  record Token(String placeholder, Kind kind) {
    public Token {
      if (placeholder.isBlank()) {
        throw new IllegalArgumentException("a token needs a placeholder");
      }
    }
  }

  /**
   * The result of masking a text.
   *
   * @param text the text with every masked value replaced by its placeholder
   * @param tokens the tokens used in {@code text}, in order of first appearance
   */
  record MaskedText(String text, List<Token> tokens) {
    public MaskedText {
      tokens = List.copyOf(tokens);
    }
  }

  /**
   * Masks a text inside a turn.
   *
   * @param turnId the turn whose vault keeps the values
   * @param text the text to mask
   * @param declaredSubjects subjects to mask as declared, may be empty
   * @return the masked text and its tokens
   */
  MaskedText mask(String turnId, String text, Collection<String> declaredSubjects);

  /**
   * Puts the values back in a text, for the tokens of this turn only.
   *
   * @param turnId the turn whose vault is read
   * @param text a text that may hold tokens of this turn
   * @return the text with this turn's tokens replaced; any other token is left untouched
   */
  String unmask(String turnId, String text);

  /**
   * Empties the vault of the turn. A later {@link #unmask} of its tokens changes nothing.
   *
   * @param turnId the turn that ended
   */
  void endTurn(String turnId);
}
