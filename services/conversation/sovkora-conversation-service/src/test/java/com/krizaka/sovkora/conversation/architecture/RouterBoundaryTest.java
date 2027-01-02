package com.krizaka.sovkora.conversation.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.*;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.krizaka.sovkora.conversation.architecture.fixture.PlantedClass;
import com.krizaka.sovkora.test.support.architecture.GovernanceSubjects;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import java.io.IOException;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;

/**
 * Router-specific architectural boundary tests. Enforces that router infrastructure classes
 * maintain proper encapsulation and that Spring AI types do not leak into the router layer.
 */
class RouterBoundaryTest {

  private static JavaClasses routerClasses;

  @BeforeAll
  static void importClasses() {
    routerClasses =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.krizaka.sovkora.conversation");
  }

  @Test
  @DisplayName("[ERR-110] Config infrastructure classes must not be public")
  void configClassesMustBePackagePrivate() {
    classes()
        .that()
        .resideInAPackage("com.krizaka.sovkora.conversation.infrastructure.config..")
        .and()
        .areNotInterfaces()
        .and()
        .areNotAnnotatedWith(Configuration.class)
        .and()
        .haveSimpleNameNotEndingWith("Properties")
        .and()
        .areNotMemberClasses()
        .should()
        .notBePublic()
        .because(
            "Infrastructure filters and request wrappers must be package-private [ERR-110, ADR-009]."
                + " @Configuration, *Properties, and nested member classes are exempt"
                + " (Spring Binder requirement).")
        .check(routerClasses);
  }

  @Test
  @DisplayName("[Section 1.A] Router must not depend on Spring AI framework types")
  void routerMustNotDependOnSpringAi() {
    noClasses()
        .that()
        .resideInAPackage("com.krizaka.sovkora.conversation..")
        .should()
        .dependOnClassesThat()
        .resideInAPackage(GovernanceSubjects.target("Section 1.A", "org.springframework.ai.."))
        .because(
            "Spring AI types must remain encapsulated inside sovkora-engine-core."
                + " Router interacts only through AiClient facade [Section 1.A, ADR-005]")
        .check(routerClasses);
  }

  @Test
  @DisplayName("[Gate-DI] Router classes must not use @Autowired on fields")
  void noFieldInjection() {
    noFields()
        .that()
        .areDeclaredInClassesThat()
        .resideInAPackage("com.krizaka.sovkora.conversation..")
        .should()
        .beAnnotatedWith(Autowired.class)
        .because(
            "Field injection is prohibited. Constructor-based DI is mandatory [ADR-012, AGENTS.md]")
        .check(routerClasses);
  }

  @Test
  @DisplayName("[ERR-106] Router DTO package must not depend on identity domain types")
  void routerDtoIsDomainBlind() {
    noClasses()
        .that()
        .resideInAPackage("com.krizaka.sovkora.conversation.domain.model..")
        .should()
        .dependOnClassesThat()
        .resideInAPackage(GovernanceSubjects.target("ERR-106", "com.krizaka.users.domain.."))
        .because(
            "DTO layer must be domain-blind — domain-to-DTO mapping happens at factory boundary [ERR-106]")
        .check(routerClasses);
  }

  @Test
  @DisplayName("[ERR-102] Router endpoints must not import identity entities")
  void routerEndpointsDoNotLeakEntities() {
    endpointsKnowTheContractOnly().check(routerClasses);
  }

  private static ArchRule endpointsKnowTheContractOnly() {
    return noClasses()
        .that()
        .resideInAPackage("com.krizaka.sovkora.conversation.infrastructure.adapter..")
        .should()
        .dependOnClassesThat(IdentityContract.beyond("ERR-102"))
        .because(
            "Endpoints must interact with identity only through service interfaces and DTOs [ERR-102]");
  }

  @Test
  @DisplayName("[ERR-102] fails on a planted import of an identity entity")
  void theEntityRuleCatchesAPlantedImport(@TempDir Path refused, @TempDir Path allowed)
      throws IOException {
    String planted = "com.krizaka.sovkora.conversation.infrastructure.adapter.PlantedEndpoint";
    String beyond =
        "com.krizaka.users.persistence.infrastructure.adapter.persistence.entity.ApiKeyEntity";

    JavaClasses breach = PlantedClass.dependingOn(refused, planted, beyond);
    JavaClasses contract =
        PlantedClass.dependingOn(allowed, planted, "com.krizaka.users.domain.model.User");
    ArchRule rule = endpointsKnowTheContractOnly();

    assertThatThrownBy(() -> rule.check(breach))
        .isInstanceOf(AssertionError.class)
        .hasMessageContaining(planted)
        .hasMessageContaining(beyond);
    assertThatCode(() -> rule.check(contract)).doesNotThrowAnyException();
  }
}
