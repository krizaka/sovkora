package com.krizaka.sovkora.engine.persistence.architecture;

import static org.junit.jupiter.api.Assertions.*;

import com.krizaka.sovkora.test.support.architecture.GovernanceSubjects;
import com.krizaka.sovkora.test.support.architecture.Workspace;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.opentest4j.AssertionFailedError;

/**
 * The guard every governance rule must carry [GOV-006], run where the repository-wide rules run.
 *
 * <p>Here rather than in {@code sovkora-test-support}, which declares no test engine: [PACK-001]
 * and [BILL-001] already run from this module for the same reason.
 */
class GovernanceSubjectsTest {

  @Test
  @DisplayName(
      "[GOV-006] an empty population fails the rule, naming the rule and what it found none of")
  void anEmptyPopulationFailsNamingTheRule() {
    AssertionFailedError list =
        assertThrows(
            AssertionFailedError.class,
            () -> GovernanceSubjects.require("PACK-001", "pack rows", List.of()));
    AssertionFailedError map =
        assertThrows(
            AssertionFailedError.class,
            () -> GovernanceSubjects.require("X-1", "entries", Map.of()));

    assertTrue(list.getMessage().contains("[PACK-001] examined no pack rows"), list.getMessage());
    assertTrue(map.getMessage().contains("[X-1] examined no entries"), map.getMessage());
  }

  @Test
  @DisplayName("[GOV-006] a non-empty population is returned unchanged")
  void aNonEmptyPopulationPassesThrough() {
    List<String> packs = List.of("wellbeing");

    assertSame(packs, GovernanceSubjects.require("PACK-001", "pack rows", packs));
  }

  @Test
  @DisplayName("[GOV-006] every governance rule is non-vacuous by construction")
  void everyRuleIsNonVacuous() {
    assertDoesNotThrow(GovernanceSubjects::assertEveryRuleIsNonVacuous);
  }

  @Test
  @DisplayName("[GOV-006] a target that matches nothing fails, naming the rule and the target")
  void aTargetThatMatchesNothingFails() {
    String goneClass = "com.krizaka.users.service.IdentityService";
    String gonePackage = "org.springframework.data.renamed..";

    for (String gone : List.of(goneClass, gonePackage)) {
      AssertionFailedError failure =
          assertThrows(
              AssertionFailedError.class, () -> GovernanceSubjects.target("ERR-102", gone));
      assertTrue(failure.getMessage().contains("[ERR-102] forbids " + gone), failure.getMessage());
    }
    for (String present :
        List.of("org.springframework.data..", "java.util.logging..", "java.util.List")) {
      assertEquals(present, GovernanceSubjects.target("ERR-102", present));
    }
  }

  @Test
  @DisplayName("[GOV-006] no rule of a module may select nothing or forbid what does not exist")
  void noModuleRuleMaySelectNothing(@TempDir Path repository) throws IOException {
    Path rules = Files.createDirectories(repository.resolve("engine/planted/src/test/java"));
    Files.writeString(
        rules.resolve("PlantedRulesTest.java"),
        """
        import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

        class PlantedRulesTest {
          static final String GONE = "com.constant..";

          @DisplayName("a string that opens a comment: (*Request/*Response)")
          void rules() {
            noClasses().should().dependOnClassesThat().resideInAPackage(GONE);
            noClasses().should().dependOnClassesThat().resideInAPackage("java.util..")
                .orShould().dependOnClassesThat().resideInAPackage("com.second..");
            noClasses().should().dependOnClassesThat().resideInAPackage("..persistence..");
            // a comment that says allowEmptyShould is not a call
            noClasses().should().dependOnClassesThat().resideInAPackage("com.renamed..");
            noClasses().should().dependOnClassesThat()
                .resideInAPackage(GovernanceSubjects.target("X-1", "com.guarded.."));
            classes().should().bePublic().allowEmptyShould(true);
          }

          /** What closes the comment the string seemed to open. */
          void last() {}
        }
        """);

    Files.writeString(
        Files.createDirectories(repository.resolve("engine/planted/src/main/java/a/persistence"))
            .resolve("Row.java"),
        "package a.persistence;");
    // CI clones krizaka-java inside the repository: its rules and its packages are not ours.
    Path clone = repository.resolve(".krizaka-java/lib");
    Files.writeString(
        Files.createDirectories(clone.resolve("src/main/java/com/renamed")).resolve("Row.java"),
        "package com.renamed;");
    Files.writeString(
        Files.createDirectories(clone.resolve("src/test/java")).resolve("ClonedRulesTest.java"),
        """
        import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

        class ClonedRulesTest {
          void rules() {
            noClasses().should().dependOnClassesThat().resideInAPackage("com.cloned..");
          }
        }
        """);

    AssertionFailedError failure =
        assertThrows(
            AssertionFailedError.class,
            () -> GovernanceSubjects.assertEveryModuleRuleIsNonVacuous(repository));

    String file = "engine/planted/src/test/java/PlantedRulesTest.java";
    assertTrue(failure.getMessage().contains(file + " calls allowEmptyShould"));
    for (String gone : List.of("com.renamed..", "com.constant..", "com.second..")) {
      assertTrue(failure.getMessage().contains(file + " forbids " + gone + ", which matches"));
    }
    assertFalse(failure.getMessage().contains("..persistence.."), failure.getMessage());
    assertFalse(failure.getMessage().contains("com.guarded"), failure.getMessage());
    assertFalse(failure.getMessage().contains("com.cloned"), failure.getMessage());

    Path root = Workspace.root(Path.of(System.getProperty("user.dir")), "GOV-006");
    assertDoesNotThrow(() -> GovernanceSubjects.assertEveryModuleRuleIsNonVacuous(root));
  }
}
