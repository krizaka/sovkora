package com.krizaka.sovkora.conversation.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.krizaka.sovkora.conversation.architecture.fixture.PlantedClass;
import com.krizaka.test.architecture.FrozenRules;
import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.properties.CanBeAnnotated;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.conditions.ArchConditions;
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition;
import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * Enforces engine isolation, Spring AI model injection boundaries, and router routing architecture.
 */
class EngineArchitectureTest {

  private static JavaClasses allAppClasses;

  @BeforeAll
  static void importClasses() {
    allAppClasses =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.krizaka.sovkora");
  }

  @Test
  @DisplayName(
      "Classes in com.krizaka.sovkora.engine.core.. do not define custom maps or registries for resolving AI models")
  void executionDoesNotDependOnRegistryOrOverrides() {
    noClasses()
        .that()
        .resideInAPackage("com.krizaka.sovkora.engine.core..")
        .should()
        .dependOnClassesThat()
        .haveSimpleName("EngineModelRegistry")
        .orShould()
        .haveSimpleNameEndingWith("ModelRegistry")
        .because("EngineModelRegistry is deleted and orchestration should rely on native DI")
        .check(allAppClasses);
  }

  @Test
  @DisplayName("Custom security filters do not re-implement token decoding or authority checks")
  void customSecurityFiltersDoNotReimplementTokenDecodingOrAuthorityChecks() {
    filtersKnowTheContractOnly().check(allAppClasses);
  }

  private static ArchRule filtersKnowTheContractOnly() {
    return noClasses()
        .that()
        .resideInAPackage("com.krizaka.sovkora.conversation..")
        .and()
        .haveSimpleNameEndingWith("Filter")
        .should()
        .dependOnClassesThat(IdentityContract.beyond("security filters"))
        .because(
            "Custom security filters must not bypass official Spring Security token decoding or authority checks");
  }

  @Test
  @DisplayName("The filter rule fails on a planted dependency on the identity service")
  void theFilterRuleCatchesAPlantedDependency(@TempDir Path refused, @TempDir Path allowed)
      throws IOException {
    String planted = "com.krizaka.sovkora.conversation.infrastructure.config.filter.PlantedFilter";
    String beyond = "com.krizaka.users.domain.ports.inbound.IdentityService";

    JavaClasses breach = PlantedClass.dependingOn(refused, planted, beyond);
    JavaClasses contract =
        PlantedClass.dependingOn(allowed, planted, "com.krizaka.users.domain.model.User");
    ArchRule rule = filtersKnowTheContractOnly();

    assertThatThrownBy(() -> rule.check(breach))
        .isInstanceOf(AssertionError.class)
        .hasMessageContaining(planted)
        .hasMessageContaining(beyond);
    assertThatCode(() -> rule.check(contract)).doesNotThrowAnyException();
  }

  @Test
  @DisplayName("Engine is final and communicates only through Spring AI model interfaces")
  void engineCommunicatesOnlyThroughSpringAiInterfaces() {
    // Assert Engine class is final
    classes()
        .that()
        .haveFullyQualifiedName("com.krizaka.sovkora.engine.core.application.engine.Engine")
        .should()
        .haveModifier(com.tngtech.archunit.core.domain.JavaModifier.FINAL)
        .because("Engine must be final")
        .check(allAppClasses);

    // Assert Engine/AbstractEngine does not use concrete model implementations directly
    noClasses()
        .that()
        .resideInAPackage("com.krizaka.sovkora.engine.core.application.engine..")
        .should()
        .dependOnClassesThat()
        .haveSimpleName("OpenAiChatModel")
        .orShould()
        .dependOnClassesThat()
        .haveSimpleName("OllamaChatModel")
        .orShould()
        .dependOnClassesThat()
        .haveSimpleName("OpenAiImageModel")
        .because("Engine must only communicate through official Spring AI model interfaces")
        .check(allAppClasses);
  }

  @Test
  @DisplayName(
      "All controllers reside in an infrastructure.adapter.. ingress and never bypass the DynamicPipelineExecutor layer")
  void controllersResideInEndpointAndDoNotBypassPipeline() {
    // Strangler-fig Phase 2: each bounded context owns its segregated REST ingress
    // (identity hosts auth/profile/api-keys/credentials); the invariant is that a
    // controller lives in ITS module's infrastructure.adapter.. package [ERR-112].
    classes()
        .that()
        .haveSimpleNameEndingWith("Controller")
        .should()
        .resideInAPackage("..infrastructure.adapter..")
        .because("All controllers must reside in their module's infrastructure.adapter.. package")
        .check(allAppClasses);

    // Assert that controllers never bypass DynamicPipelineExecutor/AiClient/GraphEngine to
    // call
    // models directly
    noClasses()
        .that()
        .resideInAPackage("com.krizaka.sovkora.conversation.infrastructure.adapter..")
        .should()
        .dependOnClassesThat()
        .haveSimpleName("Engine")
        .orShould()
        .dependOnClassesThat()
        .haveSimpleName("AbstractEngine")
        .because(
            "Controllers must not bypass the DynamicPipelineExecutor/AiClient layer to interact with the engine directly")
        .check(allAppClasses);
  }

  /** The annotations that make a route carry its own rule (the kit's AuthzRules, from 0.14). */
  private static final List<String> AUTHZ_ANNOTATIONS =
      List.of(
          "org.springframework.security.access.prepost.PreAuthorize",
          "org.springframework.security.access.annotation.Secured",
          "jakarta.annotation.security.RolesAllowed");

  private static final List<String> MAPPING_ANNOTATIONS =
      List.of(
          "org.springframework.web.bind.annotation.GetMapping",
          "org.springframework.web.bind.annotation.PostMapping",
          "org.springframework.web.bind.annotation.PutMapping",
          "org.springframework.web.bind.annotation.DeleteMapping",
          "org.springframework.web.bind.annotation.PatchMapping",
          "org.springframework.web.bind.annotation.RequestMapping");

  private static boolean carriesAny(CanBeAnnotated element, List<String> annotations) {
    return annotations.stream().anyMatch(element::isAnnotatedWith);
  }

  @Test
  @DisplayName("Every endpoint carries an authorization rule (existing debt frozen)")
  void endpointsCarryAuthorizationRule() {
    // Today the routes are protected by the matcher list of SecurityConfig, closed by one final
    // /api/v1/** rule. The kit's AuthzRules (krizaka-test-support 0.14+, this build is on 0.12)
    // asks for an annotation on each endpoint; the debt is frozen in archunit_store/
    // (krizaka-internal#7546) and can only shrink: a new unprotected endpoint fails the build.
    ArchRule rule =
        ArchRuleDefinition.methods()
            .that(
                DescribedPredicate.describe(
                    "are annotated with a Spring MVC request mapping",
                    (JavaMethod method) -> carriesAny(method, MAPPING_ANNOTATIONS)))
            .and()
            .areDeclaredInClassesThat()
            .areAnnotatedWith("org.springframework.web.bind.annotation.RestController")
            .should(
                ArchConditions.have(
                    DescribedPredicate.describe(
                        "@PreAuthorize, @Secured or @RolesAllowed at method or class level",
                        (JavaMethod method) ->
                            carriesAny(method, AUTHZ_ANNOTATIONS)
                                || carriesAny(method.getOwner(), AUTHZ_ANNOTATIONS))))
            .as("every @RestController endpoint carries an authorization annotation")
            .because("an endpoint with no rule is open to every caller (krizaka-internal#7546)");
    FrozenRules.check(rule, allAppClasses);
  }
}
