package com.krizaka.sovkora.conversation.architecture;

import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideOutsideOfPackages;

import com.krizaka.sovkora.test.support.architecture.GovernanceSubjects;
import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClass;

/**
 * What this service may know of the users service: the contract of {@code krizaka-users-api}.
 *
 * <p>The identity library itself is not on the classpath, so a rule that names one of its packages
 * cannot be checked and was wrong for months. The rules refuse everything beyond the contract
 * instead: the entities and the services of the library are refused wherever they move. Its HTTP
 * client ({@code com.krizaka.users.client}) is refused too, on purpose: the service reaches it
 * through the ports of the contract.
 */
final class IdentityContract {

  private IdentityContract() {}

  /**
   * The identity types outside the contract.
   *
   * @param rule the identifier of the rule that forbids them
   */
  static DescribedPredicate<JavaClass> beyond(String rule) {
    return resideInAPackage(GovernanceSubjects.target(rule, "com.krizaka.users.."))
        .and(
            resideOutsideOfPackages(
                GovernanceSubjects.target(rule, "com.krizaka.users.domain.model.."),
                GovernanceSubjects.target(rule, "com.krizaka.users.domain.port.."),
                GovernanceSubjects.target(rule, "com.krizaka.users.domain.exception..")))
        .as("are identity types beyond the contract of krizaka-users-api");
  }
}
