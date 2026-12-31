# Concepts

Sovkora is an AI platform that works for you. Your documents, prompts and results stay yours. There is no telemetry.

## Three parts

1. **The apps.** The web app, the mobile app and Sovkora Desktop. You ask, they show the answer.
2. **The platform.** It checks who you are, picks the model for each request and records the result.
3. **The models.** Some answer on your own device, some in the cloud, and heavy jobs such as images and video run in the background and report back.

## A request, step by step

You ask for something. Sovkora does five things, in this order:

1. It knows who you are and what your plan allows.
2. For a Studio run, it checks the content policy before any cost.
3. It adds the context the request needs and picks a model.
4. It runs the job, on your device or in the cloud.
5. It writes a **run record**: what ran, where, how long, what it cost.

## Packs and Studios

- A **pack** is the toolbox of a trade or a need: its Studios and the lists of choices they offer. It says what it wants, never which model or provider.
- A **Studio** is one tool of a pack, the one you open to make one precise thing. It has settings, steps and a result.
- The **platform** runs every pack. It picks the model when you chose none, and it knows no pack in particular.
- A **run** is one execution of a Studio. Every run has an id, a price and a result you can open again.

Example: **Image generation** is a Studio, in the **Media** pack.

## Jobs

Anything that takes more than a moment is a **job**. It runs in the background: you can leave, and come back to its result.

## Who decides what

- **You** decide the models, the plan, the content policy and who may sign in.
- **Nothing is refused by default**, except content that sexualises minors. That one is always refused.

## Where the details live

The [models](../_generated/MODELS.md) page lists every supported model.

## Next

- [Quickstart](101.md): your first answer in five minutes.
- [Run a Studio](STUDIO_GUIDE.md): see a run end to end.
- [Content policy](CONTENT_POLICY.md): what you can allow or refuse.
