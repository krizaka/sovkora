-- DigitalOcean retires openai-gpt-5-nano on 2026-12-11 (krizaka-internal#4872): after that date a call to it
-- answers 404 model_not_found. Every row that names it moves to openai-gpt-6-luna: the registry row, the feature
-- routes (orazaka_feature_models) and the runtime settings. Idempotent: a database that never listed the retired
-- model is left as it was (no successor row is invented). The successor's price is the provider's (about 2x on input,
-- founder 2026-11-24: no budget cap); the billing pricebook lives in another database and moves with its own migration.
DO $$
DECLARE
    retired   CONSTANT TEXT := 'openai-gpt-5-nano';
    successor CONSTANT TEXT := 'openai-gpt-6-luna';
BEGIN
    IF EXISTS (SELECT 1 FROM orazaka_models WHERE model_name = retired) THEN
        IF NOT EXISTS (SELECT 1 FROM orazaka_models WHERE model_name = successor) THEN
            -- Rename in place: ON UPDATE CASCADE carries the feature routes.
            UPDATE orazaka_models
               SET model_name = successor,
                   model_label = 'GPT-6 Luna',
                   context_window = 1050000
             WHERE model_name = retired;
        ELSE
            -- The successor is listed already: it takes the default and the routes, the retired row leaves.
            UPDATE orazaka_models SET is_default = FALSE
             WHERE model_name = retired AND is_default;
            UPDATE orazaka_models SET is_default = TRUE
             WHERE model_name = successor
               AND category = (SELECT category FROM orazaka_models WHERE model_name = retired)
               AND NOT EXISTS (SELECT 1 FROM orazaka_models d
                                WHERE d.category = orazaka_models.category AND d.is_default
                                  AND d.model_name <> retired);
            -- A feature that already lists the successor keeps that one row.
            DELETE FROM orazaka_feature_models r
             WHERE r.model_name = retired
               AND EXISTS (SELECT 1 FROM orazaka_feature_models s
                            WHERE s.feature_key = r.feature_key AND s.model_name = successor);
            UPDATE orazaka_feature_models SET model_name = successor WHERE model_name = retired;
            DELETE FROM orazaka_models WHERE model_name = retired;
        END IF;
    END IF;
    UPDATE orazaka_runtime_config SET config_value = successor WHERE config_value = retired;
END
$$;
