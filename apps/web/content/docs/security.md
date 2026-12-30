# Security policy — Sovkora

**Please do not report vulnerabilities in public.**

## Reporting

Write to us through the [Krizaka contact form](https://www.krizaka.com/en/contact) without technical details, and we
will open a private channel.

We acknowledge a report within **two business days**, keep you informed while we fix it, publish an advisory with the
fixed release, and credit you unless you prefer otherwise.

## Supported versions

| Version                                                       | Supported                                       |
| ------------------------------------------------------------- | ----------------------------------------------- |
| The latest Sovkora release (one version for the whole bundle) | yes                                             |
| The previous minor release                                    | security fixes for 90 days after the next minor |
| Anything older                                                | no — update to the latest release               |

## In scope

The platform, its web and admin apps, Sovkora Desktop and the mobile app, the release artefacts and the reference packs.
Third-party software we ship is reported to its authors; tell us too if it affects Sovkora's defaults.

## What an installation provides

- No default password: every secret is generated at install and readable by the platform only.
- Remote access goes through TLS.
- Release artefacts are signed and verified before they run.
- No telemetry: Sovkora sends nothing to Krizaka.
