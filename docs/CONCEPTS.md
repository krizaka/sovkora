---
title: 'Concepts'
description: 'The whole Sovkora model on one page: clients, engine, workers, packs, Studios and runs.'
category: Getting Started
order: 2
---
# Concepts

Sovkora is an AI platform you run yourself. Your documents, prompts and results stay on your machine. There is no telemetry.

## Three layers

1. **Clients.** The web app, the mobile app and the `orazaka` command line. They never talk to a model directly.
2. **The engine.** One Java backend. It checks who you are, routes each request, and runs it through the pipeline.
3. **Workers and models.** Local models (through Ollama) answer chat. Workers do the heavy jobs, such as images and video, and report back.

## A request, step by step

You ask for something. The engine does five things, in this order:

1. It knows who you are and what your plan allows.
2. For a Studio run, it checks the content policy before any cost.
3. It enriches the prompt with context and picks a model.
4. It runs the job, on your hardware or on a provider you chose.
5. It writes a **run record**: what ran, where, how long, what it cost.

The ordered filters in steps 2 and 3 are the **interceptor pipeline**. A fixed core chain runs first, then the interceptors an operator configured in the database.

## Packs and Studios

- A **pack** is the toolbox of a trade or a need: its Studios and the lists of choices they offer. It says what it wants, never which model or provider.
- A **Studio** is one tool of a pack, the one you open to make one precise thing. It has settings, steps and a result.
- The **engine** runs every pack. It picks the model when you chose none, and it knows no pack in particular.
- A **run** is one execution of a Studio. Every run has an id, a price and a result you can open again.

Example: **Image generation** is a Studio, in the **Media** pack. A pack is never called a Studio, nor a Studio a pack.

On disk, a pack is a folder. Installing one adds data, not code.

## Jobs and workers

Anything that takes more than a moment is a **job**. Jobs travel over a message queue to a **worker**, which can be written in any language. The queue contract is in the [worker protocol](WORKER_PROTOCOL.md).

## Who decides what

- **You, the operator,** decide the models, the plans, the content policy and who may sign in.
- **Nothing is refused by default** on a fresh install, except content that sexualises minors. That one is always refused.

## Where the details live

The reference pages are generated from the code, so they are always current: the [API](_generated/API_REFERENCE.md), the [CLI](_generated/CLI.md), the [models](_generated/MODELS.md), the [architecture](_generated/ARCHITECTURE.md) with its modules, interceptors, business layer and decision records.

## Next

- [Quickstart](101.md): run it in five minutes.
- [Run a Studio](STUDIO_GUIDE.md): see a run end to end.
- [Content policy](CONTENT_POLICY.md): what you can allow or refuse.
