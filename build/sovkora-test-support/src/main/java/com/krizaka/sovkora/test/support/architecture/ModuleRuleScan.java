package com.krizaka.sovkora.test.support.architecture;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Reads the ArchUnit rules the modules write in their own tests, for {@link GovernanceSubjects}
 * [GOV-006]: what can make such a rule pass while it guards nothing.
 *
 * <p>ArchUnit checks that a rule selected classes ({@code that()}), never that the package or the
 * class it forbids exists ({@code dependOnClassesThat()}). So a renamed package leaves a ban that
 * is always green. A target written as a literal is looked for in the repository's own sources,
 * then on the test classpath, then among {@link #ABSENT_ON_PURPOSE}.
 */
final class ModuleRuleScan {

  private static final Pattern COMMENT = Pattern.compile("(?s:/\\*.*?\\*/)|(?m:^\\s*//.*$)");

  /** {@code dependOnClassesThat().<selector>(<arguments>)}, its guarded arguments removed first. */
  private static final Pattern TARGET =
      Pattern.compile(
          "(?:dependOnClassesThat|accessClassesThat)\\(\\)\\s*"
              + "\\.(?:resideInAPackage|resideInAnyPackage|haveFullyQualifiedName|haveSimpleName)"
              + "\\(([^)]*)\\)");

  private static final Pattern ARCHUNIT_IMPORT =
      Pattern.compile("(?m)^import (static )?com\\.tngtech\\.archunit\\.");
  private static final Pattern GUARDED_TARGET = Pattern.compile("\\btarget\\([^)]*\\)");
  private static final Pattern LITERAL = Pattern.compile("\"([^\"]+)\"");

  private static final String PROVIDER_MODEL =
      "a provider's model of Spring AI: the engine speaks to the interfaces only";

  private static final String NO_SUCH_PACKAGE_YET =
      "no Java package has this name today; the core may not depend on one the day it exists";

  private static final String PRODUCT =
      "a product: it depends on the engine, and its code is never in this repository";

  /**
   * The targets that match nothing and must: what was deleted and may not come back, and what a
   * module may never start to depend on. Each has its reason; a typing error has none.
   */
  private static final Map<String, String> ABSENT_ON_PURPOSE =
      Map.of(
          "EngineModelRegistry", "deleted: the engine gets its models by injection",
          "OpenAiChatModel", PROVIDER_MODEL,
          "OllamaChatModel", PROVIDER_MODEL,
          "OpenAiImageModel", PROVIDER_MODEL,
          "com.krizaka.users..", "the identity library: no module of the engine or the edge has it",
          "com.krizaka.sovkora.pack..", NO_SUCH_PACKAGE_YET,
          "com.krizaka.sovkora.packs..", NO_SUCH_PACKAGE_YET,
          "com.krizaka.sovkora.studios..", NO_SUCH_PACKAGE_YET,
          "com.krizaka.yomizaka..", PRODUCT,
          "com.krizaka.akinaza..", PRODUCT);

  private ModuleRuleScan() {}

  /**
   * The test sources that write ArchUnit rules; {@code e2e/} is never run by CI and is left out.
   */
  static List<Path> ruleFiles(Path repositoryRoot) {
    return RepositoryTree.files(repositoryRoot).stream()
        .filter(file -> file.toString().endsWith(".java"))
        .filter(file -> slashed(repositoryRoot.relativize(file)).contains("src/test/java/"))
        .filter(file -> !slashed(repositoryRoot.relativize(file)).startsWith("e2e/"))
        .filter(file -> ARCHUNIT_IMPORT.matcher(read(file)).find())
        .toList();
  }

  /** What lets a rule of {@code ruleFiles} pass over nothing, one line per problem. */
  static List<String> problems(Path repositoryRoot, List<Path> ruleFiles) {
    Set<String> ownPackages = ownPackages(repositoryRoot);
    Set<String> ownClasses = ownClasses(repositoryRoot);
    List<String> problems = new ArrayList<>();
    for (Path file : ruleFiles) {
      String source = COMMENT.matcher(read(file)).replaceAll("");
      String name = slashed(repositoryRoot.relativize(file));
      if (source.contains("allowEmptyShould")) {
        problems.add(
            name + " calls allowEmptyShould, which lets a rule pass having selected nothing");
      }
      literalTargets(source).stream()
          .filter(target -> !ABSENT_ON_PURPOSE.containsKey(target))
          .filter(target -> !ownPackages.contains(packageOf(target)))
          .filter(target -> !ownClasses.contains(target))
          .filter(target -> !isOnTheClasspath(target))
          .forEach(target -> problems.add(name + " forbids " + target + ", which matches nothing"));
    }
    return problems;
  }

  /** Whether a package pattern ({@code com.example..}) or a full class name is on the classpath. */
  static boolean isOnTheClasspath(String target) {
    if (!target.endsWith("..")) {
      return ClassLoader.getSystemResource(target.replace('.', '/') + ".class") != null;
    }
    AtomicBoolean found = new AtomicBoolean();
    // One class is enough: the rest of the package is not read.
    new ClassFileImporter()
        .withImportOption(location -> found.compareAndSet(false, true))
        .importPackages(packageOf(target));
    return found.get();
  }

  private static List<String> literalTargets(String source) {
    List<String> targets = new ArrayList<>();
    Matcher rule = TARGET.matcher(GUARDED_TARGET.matcher(source).replaceAll("guarded"));
    while (rule.find()) {
      LITERAL.matcher(rule.group(1)).results().forEach(literal -> targets.add(literal.group(1)));
    }
    return targets;
  }

  private static String packageOf(String target) {
    return target.endsWith("..") ? target.substring(0, target.length() - 2) : target;
  }

  /** Every package of the repository's production sources, and each of its parents. */
  private static Set<String> ownPackages(Path repositoryRoot) {
    return ownTypes(repositoryRoot).stream()
        .flatMap(
            type ->
                Pattern.compile("\\.")
                    .splitAsStream(type)
                    .collect(
                        Collectors.collectingAndThen(Collectors.toList(), ModuleRuleScan::parents))
                    .stream())
        .collect(Collectors.toSet());
  }

  private static List<String> parents(List<String> segments) {
    List<String> packages = new ArrayList<>();
    for (int length = 1; length < segments.size(); length++) {
      packages.add(String.join(".", segments.subList(0, length)));
    }
    return packages;
  }

  /** Every class of the repository's production sources, by its simple and by its full name. */
  private static Set<String> ownClasses(Path repositoryRoot) {
    return ownTypes(repositoryRoot).stream()
        .flatMap(type -> Stream.of(type, type.substring(type.lastIndexOf('.') + 1)))
        .collect(Collectors.toSet());
  }

  private static List<String> ownTypes(Path repositoryRoot) {
    String sources = "src/main/java/";
    return RepositoryTree.files(repositoryRoot).stream()
        .map(file -> slashed(repositoryRoot.relativize(file)))
        .filter(file -> file.contains(sources) && file.endsWith(".java"))
        .map(file -> file.substring(file.indexOf(sources) + sources.length(), file.length() - 5))
        .map(type -> type.replace('/', '.'))
        .toList();
  }

  private static String slashed(Path path) {
    return path.toString().replace('\\', '/');
  }

  private static String read(Path file) {
    try {
      return Files.readString(file);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }
}
