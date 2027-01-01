package com.krizaka.sovkora.test.support.architecture;

import static org.junit.jupiter.api.Assertions.fail;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaCodeUnit;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.JavaMethodCall;
import com.tngtech.archunit.core.domain.JavaModifier;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.lang.ArchRule;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The one guard every scanning governance rule passes its subjects through [GOV-006].
 *
 * <p><b>Inert in a third way.</b> A control can be declared and bound to nothing, bound and invoked
 * by nothing — or invoked, and handed the empty set. The third is the dangerous one because it
 * reports green: [PACK-001] checked zero packs for several phases, in the layer meant to catch the
 * other two. So a rule that scans a population must hand that population to {@link #require} before
 * judging it, and an empty population fails the rule, naming the rule and what it found none of.
 *
 * <p><b>The subjects are what the rule judges.</b> A rule about SecurityConfigs judges
 * SecurityConfigs; one about mappers judges mappers; [PACK-001]'s seed half judged seeded pack
 * rows. If there are none of them where it is invoked, it judged nothing, whatever else it walked
 * past. The first draft of this guard drew the line elsewhere — "every Mapper is final" over a
 * module with no mappers "examined every class" — and applying it showed that line would have kept
 * exactly [PACK-001]'s shape green. A rule is invoked where its subjects exist.
 *
 * <p>Made structural rather than remembered by {@link #assertEveryRuleIsNonVacuous}: a public
 * {@code assert*} that neither evaluates an ArchUnit rule (whose own {@code failOnEmptyShould}
 * applies, and which no rule may switch off) nor passes through {@link #require} fails the build —
 * so the seventh rule cannot forget what the first six were told.
 */
public final class GovernanceSubjects {

  private GovernanceSubjects() {}

  /**
   * Fails the calling rule when the population it is about to judge is empty.
   *
   * @param rule the rule's identifier, e.g. {@code PACK-001}
   * @param population what the rule scanned, in words, e.g. {@code "pack.yaml manifests"}
   * @param subjects the population itself
   * @param <T> the collection type, returned unchanged
   * @return {@code subjects}, so the call can wrap the scan
   */
  public static <T extends Collection<?>> T require(String rule, String population, T subjects) {
    if (subjects == null || subjects.isEmpty()) {
      fail(emptyMessage(rule, population));
    }
    return subjects;
  }

  /**
   * The same guard for a population held as a map.
   *
   * @param rule the rule's identifier
   * @param population what the rule scanned, in words
   * @param subjects the population
   * @param <T> the map type, returned unchanged
   * @return {@code subjects}
   */
  public static <T extends Map<?, ?>> T require(String rule, String population, T subjects) {
    if (subjects == null || subjects.isEmpty()) {
      fail(emptyMessage(rule, population));
    }
    return subjects;
  }

  /**
   * [GOV-006] Asserts every governance rule in this package is non-vacuous by construction.
   *
   * <p>Each public {@code assert*} must reach — directly or through the helpers it calls — either
   * an ArchUnit rule's {@code check}/{@code evaluate}, whose {@code failOnEmptyShould} refuses an
   * empty selection, or {@link #require}. And nothing may call {@code allowEmptyShould}, save the
   * shared standard (see {@link #assertNoEmptySelection}): that is how the ArchUnit guard was
   * switched off on thirteen rules before this existed. Its population is the rule entry points of
   * {@code com.krizaka.sovkora.test.support.architecture}.
   */
  public static void assertEveryRuleIsNonVacuous() {
    JavaClasses rules =
        new ClassFileImporter().importPackages(RULES_PACKAGE, KRIZAKA_RULES_PACKAGE);
    List<JavaMethod> entryPoints =
        require(
            "GOV-006",
            "public assert* rule entry points in " + RULES_PACKAGE,
            rules.stream()
                .flatMap(type -> type.getMethods().stream())
                .filter(method -> method.getName().startsWith("assert"))
                .filter(method -> method.getModifiers().contains(JavaModifier.PUBLIC))
                .filter(method -> method.getModifiers().contains(JavaModifier.STATIC))
                .toList());

    List<String> violations = new ArrayList<>();
    for (JavaMethod entryPoint : entryPoints) {
      if (!reachesAGuard(entryPoint, new HashSet<>())) {
        violations.add(
            entryPoint.getOwner().getSimpleName()
                + "."
                + entryPoint.getName()
                + " judges a population it never proves non-empty: pass it through"
                + " GovernanceSubjects.require, or express the rule as an ArchUnit rule");
      }
    }
    if (!violations.isEmpty()) {
      fail(
          "[GOV-006] governance rules that can pass over nothing:\n  "
              + String.join("\n  ", violations));
    }
    assertNoEmptySelection(rules);
  }

  /**
   * [GOV-006] Asserts no class lets an ArchUnit rule pass having selected nothing.
   *
   * <p>The one exception is the standard of krizaka-java ({@code KrizakaArchitecture}) and the
   * rules of its library, each by name: a module of records has no field to judge, and the standard
   * itself refuses a module where no class was imported. A name that is not in the list fails, in
   * the library too, until someone has read why it may select nothing.
   *
   * @param classes the classes that hold architecture rules
   */
  public static void assertNoEmptySelection(JavaClasses classes) {
    List<String> violations =
        require("GOV-006", "classes that hold architecture rules", classes.stream().toList())
            .stream()
            .flatMap(type -> type.getCodeUnits().stream())
            .filter(GovernanceSubjects::allowsAnEmptySelection)
            .filter(unit -> !STANDARD_MAY_SELECT_NOTHING.contains(nameOf(unit)))
            .map(GovernanceSubjects::nameOf)
            .sorted()
            .toList();
    if (!violations.isEmpty()) {
      fail(
          "[GOV-006] these call allowEmptyShould, which lets an ArchUnit rule pass having selected"
              + " nothing — the guard this rule exists to keep on:\n  "
              + String.join("\n  ", violations));
    }
  }

  private static final String RULES_PACKAGE = "com.krizaka.sovkora.test.support.architecture";

  /** The generic rules Sovkora delegates to (krizaka-test-support) are held to the same bar. */
  private static final String KRIZAKA_RULES_PACKAGE = "com.krizaka.test.architecture";

  /** What of krizaka-java's standard may select nothing, by class and method. */
  private static final Set<String> STANDARD_MAY_SELECT_NOTHING =
      Set.of(
          KRIZAKA_RULES_PACKAGE + ".KrizakaArchitecture.assertStandard",
          KRIZAKA_RULES_PACKAGE + ".KrizakaArchitecture.standardRules",
          KRIZAKA_RULES_PACKAGE + ".ReuseRules.noLocalCopyOfLibraryTypeRule",
          KRIZAKA_RULES_PACKAGE + ".ReuseRules.noBypassOfFacadeRule",
          KRIZAKA_RULES_PACKAGE + ".CodeRules.noRawHttpClientInAdaptersRule",
          KRIZAKA_RULES_PACKAGE + ".CodeRules.httpExchangeInterfacesPackagePrivateRule",
          // Offered beside the standard, not built by it; no module of Sovkora calls them.
          KRIZAKA_RULES_PACKAGE + ".CodeRules.httpExchangeSignaturesHaveNoDomainTypeRule",
          KRIZAKA_RULES_PACKAGE + ".CodeRules.featuresExposeOnlyTheirConfigurationRule");

  private static boolean allowsAnEmptySelection(JavaCodeUnit unit) {
    return unit.getMethodCallsFromSelf().stream()
        .anyMatch(call -> "allowEmptyShould".equals(call.getName()));
  }

  private static String nameOf(JavaCodeUnit unit) {
    return unit.getOwner().getName() + "." + unit.getName();
  }

  private static boolean reachesAGuard(JavaCodeUnit unit, Set<String> visited) {
    if (!visited.add(unit.getFullName())) {
      return false;
    }
    for (JavaMethodCall call : unit.getMethodCallsFromSelf()) {
      if (isGuardCall(call) || delegatesToAGuard(call, visited)) {
        return true;
      }
    }
    return false;
  }

  private static boolean isGuardCall(JavaMethodCall call) {
    JavaClass owner = call.getTargetOwner();
    String name = call.getName();
    boolean checksARule =
        owner.isAssignableTo(ArchRule.class) && ("check".equals(name) || "evaluate".equals(name));
    boolean requiresASubject =
        (owner.isEquivalentTo(GovernanceSubjects.class)
                || owner.getName().equals(KRIZAKA_RULES_PACKAGE + ".Subjects"))
            && "require".equals(name);
    return checksARule || requiresASubject;
  }

  private static boolean delegatesToAGuard(JavaMethodCall call, Set<String> visited) {
    String ownerPackage = call.getTargetOwner().getPackageName();
    if (!RULES_PACKAGE.equals(ownerPackage) && !KRIZAKA_RULES_PACKAGE.equals(ownerPackage)) {
      return false;
    }
    java.util.Optional<JavaMethod> target = call.getTarget().resolveMember();
    return target.isPresent() && reachesAGuard(target.get(), visited);
  }

  private static String emptyMessage(String rule, String population) {
    return "["
        + rule
        + "] examined no "
        + population
        + " — a rule that judges the empty set reports green and is believed. Either the scan is"
        + " pointed at the wrong place, or what it guards has moved (GOV-006).";
  }
}
