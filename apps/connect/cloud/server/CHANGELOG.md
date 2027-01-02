# @kestack/connect-cloud

## 0.0.3

### Patch Changes

- [#184](https://github.com/pkishorez/monorepo/pull/184) [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - The first release to production: Cloud knows a User's Computers and Apps, and tells each Computer what to run.
  - One Computer is primary: the first one connected, until the User chooses another. A Computer can be stopped, started again, and removed once stopped.
  - Cloud tells each Computer how to reach the User's others, so they use each other's Apps directly.
  - An AI you use, such as Claude or Codex, may use the Apps on your Computers: it connects to `/mcp`, and you sign in and choose whether it may only see or also change things. It shows an App's own cards, when it draws MCP Apps.
  - Cloud lists who may call each part of it, and lets in no one else.
  - Of a Local App, Cloud keeps its id, name, icon, description and folder. Its code never comes to Cloud.
  - Cloud says when a Computer is starting, for as long as three minutes after it was last heard.
  - Updating Connect updates its official Apps with it, and an App can still be updated on its own.
  - Cloud keeps your favourite models for the Assistant, in order, so they are on every device: each of one Computer and account, with how it thinks.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/connect-contracts@0.0.2
  - @kestack/connect-releases@0.0.2
  - @kestack/mobile-platform@0.0.9
  - @kestack/rpc-toolkit@0.0.9
  - @kestack/std-toolkit@0.0.9

## 0.0.2

### Patch Changes

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760)]:
  - @kestack/rpc-toolkit@0.0.8
  - @kestack/connect-contracts@0.0.1

## 0.0.1

### Patch Changes

- [#174](https://github.com/pkishorez/monorepo/pull/174) [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: the one part of Connect on Cloudflare. It answers the Launcher, the Connect server and the Connect UI, each through its own contract. For now it only says what it is.
- Updated dependencies [[`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/connect-contracts@0.0.1
  - @kestack/rpc-toolkit@0.0.7
