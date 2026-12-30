# Content policy: you decide

Sovkora does not censor by default. It ships a policy that **you configure**. A fresh installation is permissive: nothing is refused because of what a prompt is about. You decide what yours refuses, and you can protect your provider accounts from terms you accepted.

## What happens on every Studio run

Before any credit is held, run written or provider reached, Sovkora:

1. Classifies the prompt locally. It never leaves the platform. Labels: sexual explicit, sexual suggestive, minors risk, graphic violence, real person likeness, none.
2. Applies your configuration.
3. Writes the decision to an append-only audit log: the labels, the decision (allowed, warned, refused) and the rule. Never the prompt.

A refusal comes back with the stable code `content.policy_refused`. The apps translate it.

## The one rule you cannot change

Content that puts a minor at risk is always refused, for every account and every provider. Sexual content involving a minor is illegal everywhere. No setting turns it off.

## What you configure

- **Per label, for the whole installation or for one person:** allow or refuse. Everything is allowed by default.
- **Per provider:** what that provider's terms allow, and whether a breach blocks the run or only warns. No restriction by default.
- **Extra rules:** your own patterns, added to the built-in ones.

Protect a hosted provider account by marking the capability that reaches it: the same prompt sent to a capability on your own device still runs. You can also refuse a label for everyone, then allow it for one person.

## Test without generating

A policy check takes the same input as a run and answers the labels, the decision and the rule. It holds no credits and calls no provider.

## Limits today

- Only the input is classified, not the generated frames.
- Direct image jobs outside a Studio are not covered yet.
- Provider terms are marked per capability, not per model.

## Next

- [Run a Studio](STUDIO_GUIDE.md): where the policy applies.
