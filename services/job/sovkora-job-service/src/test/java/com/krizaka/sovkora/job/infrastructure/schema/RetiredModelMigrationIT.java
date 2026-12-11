package com.krizaka.sovkora.job.infrastructure.schema;

import static org.assertj.core.api.Assertions.assertThat;

import com.krizaka.sovkora.test.support.AbstractContainerIntegrationTest;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

/**
 * DigitalOcean retires {@code openai-gpt-5-nano} on 2026-12-11 (krizaka-internal#4872): after that
 * date a call to it answers 404 {@code model_not_found}. V6 moves every row that names it — the
 * registry row, the feature routes and the runtime settings — to {@code openai-gpt-6-luna}, whether
 * the database already lists the successor or not, so no route keeps the retired id.
 */
@SpringJUnitConfig(RetiredModelMigrationIT.NoBeans.class)
class RetiredModelMigrationIT extends AbstractContainerIntegrationTest {

  /** The shared base wires the container's ports into the Environment; no bean is needed. */
  @Configuration
  static class NoBeans {}

  private static final String RETIRED = "openai-gpt-5-nano";
  private static final String SUCCESSOR = "openai-gpt-6-luna";

  @Autowired private Environment environment;

  private String url(String database) {
    String base = environment.getRequiredProperty("spring.datasource.url");
    return base.substring(0, base.lastIndexOf('/')) + "/" + database;
  }

  private Connection connect(String database) throws Exception {
    String user = environment.getRequiredProperty("spring.datasource.username");
    String secret = environment.getRequiredProperty("spring.datasource.password");
    return DriverManager.getConnection(url(database), user, secret);
  }

  private Flyway job(String database, String target) {
    return Flyway.configure()
        .dataSource(
            url(database),
            environment.getRequiredProperty("spring.datasource.username"),
            environment.getRequiredProperty("spring.datasource.password"))
        .locations("classpath:db/migration")
        .table("flyway_history_job")
        .baselineOnMigrate(true)
        .baselineVersion("0")
        .cleanDisabled(true)
        .placeholderReplacement(false)
        .target(target)
        .load();
  }

  /** A database at V5, the extension created as the bootstrap does. */
  private void databaseBeforeV6(String database) throws Exception {
    try (Connection admin = connect("postgres");
        Statement statement = admin.createStatement()) {
      statement.execute("DROP DATABASE IF EXISTS " + database);
      statement.execute("CREATE DATABASE " + database);
    }
    try (Connection connection = connect(database);
        Statement statement = connection.createStatement()) {
      statement.execute("CREATE EXTENSION IF NOT EXISTS vector");
    }
    job(database, "5").migrate();
  }

  private void run(String database, String... sql) throws Exception {
    try (Connection connection = connect(database);
        Statement statement = connection.createStatement()) {
      for (String each : List.copyOf(List.of(sql))) {
        statement.execute(each);
      }
    }
  }

  private long count(String database, String sql) throws Exception {
    try (Connection connection = connect(database);
        Statement statement = connection.createStatement();
        ResultSet rows = statement.executeQuery(sql)) {
      rows.next();
      return rows.getLong(1);
    }
  }

  private long rowsNaming(String database, String model) throws Exception {
    return count(database, "SELECT count(*) FROM orazaka_models WHERE model_name = '" + model + "'")
        + count(
            database,
            "SELECT count(*) FROM orazaka_feature_models WHERE model_name = '" + model + "'")
        + count(
            database,
            "SELECT count(*) FROM orazaka_runtime_config WHERE config_value = '" + model + "'");
  }

  /**
   * The retired model as the hosted chat default, routed by two features and named by a setting.
   */
  private void retiredModelInUse(String database) throws Exception {
    run(
        database,
        "INSERT INTO ai_providers (name, base_url, api_key)"
            + " VALUES ('do-inference', 'https://inference.do-ai.run', 'dev')"
            + " ON CONFLICT (name) DO NOTHING",
        "UPDATE orazaka_models SET is_default = FALSE WHERE category = 'chat'",
        "INSERT INTO orazaka_models (model_name, model_label, category, provider_name, is_default,"
            + " context_window, status) VALUES ('"
            + RETIRED
            + "', 'GPT-5 nano', 'chat', 'do-inference', TRUE, 400000, 'available')",
        "INSERT INTO orazaka_feature_models (feature_key, rank, model_name) VALUES"
            + " ('test.summary', 1, '"
            + RETIRED
            + "'), ('test.extract', 1, '"
            + RETIRED
            + "')",
        "INSERT INTO orazaka_runtime_config (config_key, config_value)"
            + " VALUES ('test.chat.model', '"
            + RETIRED
            + "')");
  }

  @Test
  void aRetiredModelWithoutItsSuccessorBecomesTheSuccessorEverywhere() throws Exception {
    String database = "job_retired_model_rename_check";
    databaseBeforeV6(database);
    retiredModelInUse(database);

    assertThat(job(database, "latest").migrate().migrationsExecuted).isEqualTo(1);

    assertThat(rowsNaming(database, RETIRED)).as("rows that still name the retired id").isZero();
    assertThat(
            count(
                database,
                "SELECT count(*) FROM orazaka_models WHERE model_name = '"
                    + SUCCESSOR
                    + "' AND category = 'chat' AND is_default AND provider_name = 'do-inference'"
                    + " AND context_window = 1050000 AND status = 'available'"))
        .as("the successor is the hosted chat default, with its own context window")
        .isEqualTo(1);
    assertThat(
            count(
                database,
                "SELECT count(*) FROM orazaka_feature_models WHERE model_name = '"
                    + SUCCESSOR
                    + "'"))
        .as("both feature routes")
        .isEqualTo(2);
    assertThat(
            count(
                database,
                "SELECT count(*) FROM orazaka_runtime_config WHERE config_key = 'test.chat.model'"
                    + " AND config_value = '"
                    + SUCCESSOR
                    + "'"))
        .as("the setting")
        .isEqualTo(1);
  }

  @Test
  void aRetiredModelBesideItsSuccessorHandsOverItsRoutesAndLeaves() throws Exception {
    String database = "job_retired_model_merge_check";
    databaseBeforeV6(database);
    retiredModelInUse(database);
    run(
        database,
        "INSERT INTO orazaka_models (model_name, model_label, category, provider_name, is_default,"
            + " status) VALUES ('"
            + SUCCESSOR
            + "', 'GPT-6 Luna', 'chat', 'do-inference', FALSE, 'available')",
        // test.extract already lists the successor second: it keeps that one row, not two.
        "INSERT INTO orazaka_feature_models (feature_key, rank, model_name) VALUES"
            + " ('test.extract', 2, '"
            + SUCCESSOR
            + "')");

    job(database, "latest").migrate();

    assertThat(rowsNaming(database, RETIRED)).as("rows that still name the retired id").isZero();
    assertThat(
            count(
                database,
                "SELECT count(*) FROM orazaka_models WHERE category = 'chat' AND is_default"
                    + " AND model_name = '"
                    + SUCCESSOR
                    + "'"))
        .as("the default moves with the routes")
        .isEqualTo(1);
    assertThat(
            count(
                database,
                "SELECT count(*) FROM orazaka_models WHERE category = 'chat' AND is_default"))
        .as("still one chat default")
        .isEqualTo(1);
    assertThat(
            count(
                database,
                "SELECT count(*) FROM orazaka_feature_models WHERE feature_key = 'test.summary'"
                    + " AND rank = 1 AND model_name = '"
                    + SUCCESSOR
                    + "'"))
        .as("a route of the retired model alone")
        .isEqualTo(1);
    assertThat(
            count(
                database,
                "SELECT count(*) FROM orazaka_feature_models WHERE feature_key = 'test.extract'"))
        .as("a route that already listed the successor")
        .isEqualTo(1);
  }

  @Test
  void aDatabaseThatNeverListedTheRetiredModelIsLeftAsItWas() throws Exception {
    String database = "job_retired_model_absent_check";
    databaseBeforeV6(database);
    long models = count(database, "SELECT count(*) FROM orazaka_models");

    job(database, "latest").migrate();

    assertThat(count(database, "SELECT count(*) FROM orazaka_models")).isEqualTo(models);
    assertThat(rowsNaming(database, SUCCESSOR)).as("no successor row invented").isZero();
  }
}
