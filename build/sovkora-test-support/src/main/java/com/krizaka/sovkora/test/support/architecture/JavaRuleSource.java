package com.krizaka.sovkora.test.support.architecture;

import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.ExpressionTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.LiteralTree;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodInvocationTree;
import com.sun.source.tree.VariableTree;
import com.sun.source.util.JavacTask;
import com.sun.source.util.TreeScanner;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.tools.JavaCompiler;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;

/**
 * One test source read by the JDK's own parser, for {@link ModuleRuleScan}: the calls it makes, so
 * that a comment or a string that looks like one changes nothing.
 */
final class JavaRuleSource extends TreeScanner<Void, Void> {

  private static final Set<String> TARGET_CLAUSES =
      Set.of("dependOnClassesThat", "accessClassesThat");

  /** Where the subject of a rule starts: a selector before one of these names no target. */
  private static final Set<String> SUBJECT_CLAUSES = Set.of("that", "should");

  private static final Set<String> SELECTORS =
      Set.of("resideInAPackage", "resideInAnyPackage", "haveFullyQualifiedName", "haveSimpleName");

  private final Map<String, String> constants = new HashMap<>();
  private final List<ExpressionTree> targetArguments = new ArrayList<>();
  private boolean importsArchUnit;
  private boolean callsAllowEmptyShould;

  private JavaRuleSource() {}

  static JavaRuleSource parse(Path file) {
    JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
    JavaRuleSource source = new JavaRuleSource();
    try (StandardJavaFileManager files = compiler.getStandardFileManager(null, null, null)) {
      JavacTask task =
          (JavacTask)
              compiler.getTask(
                  null, files, null, List.of("-proc:none"), null, files.getJavaFileObjects(file));
      for (CompilationUnitTree unit : task.parse()) {
        source.importsArchUnit =
            unit.getImports().stream()
                .anyMatch(
                    line ->
                        line.getQualifiedIdentifier()
                            .toString()
                            .startsWith("com.tngtech.archunit."));
        source.scan(unit, null);
      }
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
    return source;
  }

  boolean importsArchUnit() {
    return importsArchUnit;
  }

  boolean callsAllowEmptyShould() {
    return callsAllowEmptyShould;
  }

  /**
   * The packages and classes the rules forbid, written as a literal or as a constant of the file.
   * What a call answers ({@code GovernanceSubjects.target(...)}) is checked where it runs.
   */
  List<String> forbiddenTargets() {
    List<String> targets = new ArrayList<>();
    for (ExpressionTree argument : targetArguments) {
      if (argument instanceof LiteralTree literal && literal.getValue() instanceof String text) {
        targets.add(text);
      } else if (argument instanceof IdentifierTree name
          && constants.containsKey(name.getName().toString())) {
        targets.add(constants.get(name.getName().toString()));
      }
    }
    return targets;
  }

  @Override
  public Void visitVariable(VariableTree variable, Void unused) {
    if (variable.getInitializer() instanceof LiteralTree literal
        && literal.getValue() instanceof String text) {
      constants.put(variable.getName().toString(), text);
    }
    return super.visitVariable(variable, unused);
  }

  @Override
  public Void visitMethodInvocation(MethodInvocationTree call, Void unused) {
    String name = nameOf(call);
    if (name.equals("allowEmptyShould")) {
      callsAllowEmptyShould = true;
    }
    if (SELECTORS.contains(name) && selectsATarget(call)) {
      targetArguments.addAll(call.getArguments());
    }
    return super.visitMethodInvocation(call, unused);
  }

  /** Whether the nearest clause before {@code call} in its chain is one that names a target. */
  private static boolean selectsATarget(MethodInvocationTree call) {
    ExpressionTree receiver = receiverOf(call);
    while (receiver instanceof MethodInvocationTree previous) {
      String name = nameOf(previous);
      if (TARGET_CLAUSES.contains(name)) {
        return true;
      }
      if (SUBJECT_CLAUSES.contains(name)) {
        return false;
      }
      receiver = receiverOf(previous);
    }
    return false;
  }

  private static ExpressionTree receiverOf(MethodInvocationTree call) {
    return call.getMethodSelect() instanceof MemberSelectTree select
        ? select.getExpression()
        : null;
  }

  private static String nameOf(MethodInvocationTree call) {
    return switch (call.getMethodSelect()) {
      case MemberSelectTree select -> select.getIdentifier().toString();
      case IdentifierTree identifier -> identifier.getName().toString();
      default -> "";
    };
  }
}
