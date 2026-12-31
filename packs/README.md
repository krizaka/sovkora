# Sovkora packs

> `packs` of [Sovkora](../README.md), one repository (packs, content layer). Depends on nothing else of Sovkora. Licence: [Apache-2.0](LICENSE).

Reference packs for the Sovkora Studio marketplace (document validation, media, prospection, real-estate, wellbeing…) and the pack manifest schema.

## What it provides

A pack is the **toolbox** of a trade or a need, and a **Studio** is one tool in it: the one a person opens to make one precise
thing, with its settings, its steps and its result. A pack says what it wants, never which model or provider; the engine runs
every pack and knows none in particular. So never name a pack « Studio », and add a new pack only for another trade or need: one
more tool for the same people is a Studio in the pack they have.

Reference **packs** for the Sovkora Studio marketplace. On disk, a pack is a directory with a `pack.yaml`
manifest validated against [`pack.schema.json`](pack.schema.json): i18n, studios (semver'd blueprint
DAGs) and, optionally, its own worker.

| Pack                   | Content                                                                                                                                                                                                                                                                                              |
| :--------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-analytics`       | Recommendations & insights — the recommender of ADR-078 (API scopes `reco:sync` / `reco:read`) and product analytics (ADR-081), served by the knowledge service; Data-driven UI (ADR-082), Video understanding and Creator suggestions Studios                                                       |
| `document-validation`  | Document Verification — Compliance Check (rules, sources, passages) and Document Authenticity (a PDF's signals of tampering), with its worker                                                                                                                                                        |
| `echo-toolkit`         | The Tier-W reference used by the platform tests — `DRAFT`, never on the marketplace shelf                                                                                                                                                                                                            |
| `orazaka-media`        | Media generation studios                                                                                                                                                                                                                                                                             |
| `outbound-prospection` | Prospection workflows                                                                                                                                                                                                                                                                                |
| `realestate-studio`    | Real-estate reels                                                                                                                                                                                                                                                                                    |
| `tenant-screening-qc`  | Tenant screening, Québec — a gated saga (documents, then court records, then credit) whose cut-offs are manager rules and whose credits are debited per stage; mocks only, `DRAFT`                                                                                                                   |
| `trade-showcase`       | Trade showcase studio                                                                                                                                                                                                                                                                                |
| `wellbeing`            | Wellbeing — guided journaling, session preparation, mood tracking (`REGULATED`; never "therapy": what a person brings to a professional, not a care); `wellbeing/listening/` holds the listening moment's data — presences, voices, the ear — and the risk fixtures the crisis guard is tested with) |

```bash
orazaka pack validate ./orazaka-packs/<bundle> --offline
orazaka pack install --all ./orazaka-packs
```

See [CONTRIBUTING.md](CONTRIBUTING.md) to write a pack.

## Golden cases

Each Studio outside document-validation ships **3–5 fictional inputs**, illustrative JSON outputs,
and executable output assertions in `<pack>/tests/golden/<studio>.json`. Never use customer
documents, messages, photos, or recordings. Media references use synthetic test assets.

```bash
npm ci
npm run test:golden
```

CI runs the shared harness on every PR (including prompt/model changes): it validates inputs
against the actual blueprint's JSON Schema, checks output assertions, and fails for uncovered
Studios. `golden-ratchet.json` lists the two document-validation Studio exceptions: their existing
deterministic document/ruleset goldens still run through `document-validation/worker/test_golden.py`.
An exception must be removed when Studio cases land; CI compares the list with the PR base and
rejects additions or renamed exceptions. New packs are discovered automatically, including DRAFT packs.

These offline checks validate fixture contracts, **not model quality**. The live-stack runner
uses the same cases and assertions against the Studio API; see [CONTRIBUTING.md](CONTRIBUTING.md).
The standalone CI does not provision inference or a Studio stack. The trusted `golden-stack`
CI lane runs actual cases on an operator-provisioned runner after pushes to `main` when enabled,
or via workflow dispatch; it never runs untrusted PR code.

## Build and test

```bash
cd packs && npm ci && npm test   # the pack schema and the goldens
```
Each pack worker's Python suites run in CI (`.github/workflows/ci.yml`, job `packs-workers`).

CI runs it on every pull request that touches `packs/` (ADR-029: one repository, one CI).

## Conformance: every capability proves it runs

`npm test` (and a nightly sweep, `.github/workflows/packs-conformance.yml`) reads every `pack.yaml` and, for each capability under
`requires.capabilities`, expects `<pack>/tests/conformance/<capability key without its platform prefix>.json`: a synthetic `input` and deterministic
`assertions` on the answer. The suite calls the pack worker's own handler on that input (no broker, no model, no network),
checks the input against the capability's `inputSchema` and the answer against its `outputSchema`, then runs the assertions.
The coverage table (declared against proven) is printed and written to the CI summary. A capability without a passing fixture
fails, unless `conformance-ratchet.json` records it with its follow-up ticket; that list only shrinks.
