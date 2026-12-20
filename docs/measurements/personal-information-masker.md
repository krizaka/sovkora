---
title: "PersonalInformationMasker — latency"
description: "Measured p95 of the rule-based personal information masker on 2,000 and 60,000 characters."
category: Measurement
order: 2
---

# PersonalInformationMasker — latency

The p95 of `RuleBasedPersonalInformationMaskerAdapter.mask` over 100 runs after 30 warm-up
runs, on a text dense with identifiers (a card, a SIN, an IBAN and a declared subject every
~130 characters), in one JVM on the developer machine. Regenerate with
`./mvnw test -pl engine/sovkora-engine-interceptors -Dtest=RuleBasedPersonalInformationMaskerAdapterTest -Dsovkora.measurements.write=true`.

| Characters | p95 (ms) |
|---|---|
| 2,000 | 0.596 |
| 60,000 | 6.011 |

The test fails when the file is absent or lacks these two rows, and when the 60,000-character
p95 reaches 2 s.
