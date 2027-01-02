# @kestack/connect-launcher

## 0.0.7

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

  - **Breaking:** the package is a new program, the Launcher. The `ke-connect` command and its Plugins are gone, and a computer set up with `ke-connect` is not carried over: run `npx @kestack/connect` on it and sign in.

  **Minor**

  - `npx @kestack/connect` signs a computer in, downloads Connect, and keeps it running in the background and up to date. `status` says how it is doing, and `stop` stops it.
  - A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and says why.
  - A User may stop a computer and start it again from Connect. It stays signed in.
  - The Launcher keeps each User's files apart. `--folder`, or `KESTACK_HOME`, runs one more, wholly separate Launcher.

## 0.0.2

### Patch Changes

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760)]:
  - @kestack/rpc-toolkit@0.0.8
  - @kestack/connect-contracts@0.0.1

## 0.0.1

### Patch Changes

- [#174](https://github.com/pkishorez/monorepo/pull/174) [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: the part of Connect a User installs by hand. It will sign a Computer in and keep the Connect server on it up to date. For now it only says what it is.
- Updated dependencies [[`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/connect-contracts@0.0.1
  - @kestack/rpc-toolkit@0.0.7
