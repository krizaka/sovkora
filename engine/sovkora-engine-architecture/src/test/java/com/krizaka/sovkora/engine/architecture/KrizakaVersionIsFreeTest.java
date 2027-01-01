package com.krizaka.sovkora.engine.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringBootVersion;

/**
 * Sovkora follows krizaka-java's releases: one version of it, and a robot free to propose the next.
 */
class KrizakaVersionIsFreeTest {

  private static final Path ROOT = repositoryRoot();

  @Test
  @DisplayName("Dependabot holds no version limit on com.krizaka")
  void dependabotProposesKrizakaJava() throws IOException {
    String robot = Files.readString(ROOT.resolve(".github/dependabot.yml"));

    assertThat(robot).contains("package-ecosystem: maven").doesNotContain("com.krizaka");
  }

  @Test
  @DisplayName(
      "the parent and the BOM name one krizaka-java release, and it carries Spring Boot 4.2")
  void theParentAndTheBomAreOneVersion() throws IOException {
    String pom = Files.readString(ROOT.resolve("build/sovkora-parent/pom.xml"));

    String parent =
        first("<artifactId>krizaka-parent</artifactId>\\s*<version>([^<]+)</version>", pom);
    assertThat(first("<krizaka\\.version>([^<]+)</krizaka\\.version>", pom)).isEqualTo(parent);
    assertThat(SpringBootVersion.getVersion()).startsWith("4.2.");
  }

  private static String first(String pattern, String text) {
    Matcher found = Pattern.compile(pattern).matcher(text);
    assertThat(found.find()).as(pattern).isTrue();
    return found.group(1);
  }

  private static Path repositoryRoot() {
    Path at = Path.of("").toAbsolutePath();
    while (!Files.exists(at.resolve("modules.json"))) {
      at = at.getParent();
    }
    return at;
  }
}
