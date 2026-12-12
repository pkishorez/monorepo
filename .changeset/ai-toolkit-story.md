---
'@kestack/ai-toolkit': patch
---

The Agent's own code now sits in `src/agent/`, with one adapter per harness in `src/agent/adapters/`, and each harness's `contract/` is a door, so the package has no exceptions. Its story is in `docs/story.md`. Nothing an app imports changed.
