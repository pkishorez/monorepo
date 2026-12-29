---
'@kestack/cli-platform': patch
---

**Minor**

- The first release on npm: what every kestack program on a computer needs, on macOS and Linux. `Folder`, `Downloads` kept by their SHA-256, a `Database`, `Background` to keep running, `SingleInstance`, and `Processes` to start Node programs.
- `CliPlatform.layer`, from `@kestack/cli-platform/node`, gives them all. `KESTACK_HOME` puts a program's files in a folder of your choice.
- Each service has a fake, from `@kestack/cli-platform/fake`, and they share one fake network.
- A background program runs on Node 24.24.0.
