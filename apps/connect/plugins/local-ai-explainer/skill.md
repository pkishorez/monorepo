# AI Explainer

AI Explainer turns a topic into a **series** of short narrated, animated
lessons, made on this Computer. An agent (Codex or Claude) researches the
topic from primary sources and writes each lesson; the Computer then draws
and voices it. Making a series takes a long time and may spend money on paid
inference, and on OpenRouter when the voice is `gemini`.

A series has an id, its topic and choices, a state (`queued`, `working`,
`ready` or `failed`), a line of progress, its sources and its lessons. Only
`ready` means every lesson is done; finished lessons can be watched while
the rest are still being made.

## What you can do

- `list_explainers`: every series on this Computer, with its id and state.
- `explainer_status`: one series by id, with its lessons and sources, or
  null when the id is unknown.
- `create_explainer`: queues a new series. The User approves it first.
  - `topic`: what to learn, in the User's words.
  - `agent`: `codex` or `claude`, whichever is signed in on the Computer.
  - `model`: a model of that agent, or `""` for its default.
  - `voice`: `kokoro` (free, on this Computer) or `gemini` (paid, needs the
    OpenRouter key).
  - `direction` (optional): `count` lessons (1 to 12), `minutes` per lesson
    (1 or 2), a `goal`, a `style`, and `music`.
- `retry_explainer`: resumes a failed series from its first unfinished
  lesson. The User approves it first.

## How to help

- Before creating, check `list_explainers`: the User may already have a
  series on the topic. Offer to resume a failed one instead of starting
  again.
- Ask for the goal when the topic is broad ("Rust for a Go programmer",
  not just "Rust"), and keep the lesson count small unless the User asks.
- Default to the `kokoro` voice; choose `gemini` only when the User asks.
- After creating, give the series id and say it will take a while. Check
  progress with `explainer_status` only when the User asks.
- When a series failed, read its progress line and say why in plain words.
