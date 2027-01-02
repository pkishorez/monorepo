# @kestack/cli-platform

## 0.0.9

### Patch Changes

- [`eb1147d`](https://github.com/pkishorez/monorepo/commit/eb1147d4012a53be5b72b94c946ba557323f5e58) Thanks [@pkishorez](https://github.com/pkishorez)! - **Minor**

  - The first release on npm: what every kestack program on a computer needs, on macOS and Linux. `Folder`, `Downloads` kept by their SHA-256, a `Database`, `Background` to keep running, `SingleInstance`, and `Processes` to start Node programs.
  - `CliPlatform.layer`, from `@kestack/cli-platform/node`, gives them all. `KESTACK_HOME` puts a program's files in a folder of your choice.
  - Each service has a fake, from `@kestack/cli-platform/fake`, and they share one fake network.
  - A background program runs on Node 24.24.0.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a)]:
  - @kestack/kabuki@0.0.9
  - @kestack/std-toolkit@0.0.9
