# @kestack/connect-server

## 0.0.3

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - The first release to production: the Connect server runs on a User's Computer, reachable through a free Cloudflare tunnel, which it opens anew when the old one died.
  - It runs the Apps chosen for the Computer: it downloads each one, starts it, starts it again when it ends, and updates, stops or removes it on its own. A stopped App keeps its data.
  - Local Apps: an App of your own, in a folder on the Computer, is built there and runs beside the others. **Reload** builds it again while the last good build keeps running.
  - An agent makes Apps: `add_app` writes a new one in Connect's own `sources/` folder and runs it once you say yes, `reload_app` builds it after each change and gives the errors back, and `local_apps` lists them. A new one is written with the SDK that the `connect-app` command on the Computer is from.
  - The Assistant does what is asked in a chat, on the Computer, also while Connect is closed, and uses the Apps on all your Computers. It asks before it deletes anything in an App. Each chat keeps its own account, model, thinking and speed, and sees nothing of your own setup for Claude Code or OpenCode. What you say while it works reaches it at its next step, and one Stop ends all of it. Every word is kept before anyone sees it, so a chat survives a crash. Archiving a chat ends all it does and keeps what was said. A message that reaches it twice is done once.
  - A message takes files, up to 2 GB each. They arrive in parts, go on after a restart, a lost connection or a full disk, and the agent gets their paths and sees the pictures. They are deleted with their chat, not when it is archived, and 48 hours after they arrived when they were never sent.
  - A chat's files, and the pictures its tools gave back, open at an address of their own that ends. Messages carry only where a picture is, so a chat with many loads far faster.
  - The Assistant knows how to show a picture, a video or a file of its Computer in a chat.
  - An App can be switched off for one chat. From the next message on the Assistant is not told of it there, and can’t use it on any Computer.
  - The Assistant remembers what it is told, for every chat on that Computer.
  - Each Computer keeps its own accounts: Claude, which runs on its Claude Code, and ChatGPT, Grok, GitHub Copilot, OpenCode Go, Gemini and many more, which run on the OpenCode inside Connect. It says what is left of their usage, and signs in to one with a link and a code, or a key, none of which it keeps itself.
  - It installs Claude Code when it is missing, updates one that is too old, and keeps one that can update itself up to date, unless you turned that off.
  - One address, `/mcp`, gives an AI the tools of every App that runs on the Computer, and the pages of the cards they draw.
  - It tells its address only once the name exists, so your devices reach it at the first try after a restart.
  - An App that can’t be downloaded says why while the Computer goes on trying, and so does an update, while the old one keeps running.

- Updated dependencies [[`df06630`](https://github.com/pkishorez/monorepo/commit/df06630180587264db2e681463d02be76e944446), [`eb1147d`](https://github.com/pkishorez/monorepo/commit/eb1147d4012a53be5b72b94c946ba557323f5e58), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a)]:
  - @kestack/ai-toolkit@0.0.9
  - @kestack/cli-platform@0.0.9
  - @kestack/connect-contracts@0.0.2
  - @kestack/devtools-kabuki@0.0.20
  - @kestack/kabuki@0.0.9
  - @kestack/rpc-toolkit@0.0.9
  - @kestack/std-toolkit@0.0.9

## 0.0.2

### Patch Changes

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760)]:
  - @kestack/kabuki@0.0.7
  - @kestack/rpc-toolkit@0.0.8
  - @kestack/connect-contracts@0.0.1

## 0.0.1

### Patch Changes

- [#174](https://github.com/pkishorez/monorepo/pull/174) [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: Connect's half on a Computer. It answers the Connect UI and each app's server. For now it only says what it is, and what the parts it asks say.
- Updated dependencies [[`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/connect-contracts@0.0.1
  - @kestack/kabuki@0.0.6
  - @kestack/rpc-toolkit@0.0.7
