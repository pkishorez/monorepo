---
'@kestack/ai-toolkit': patch
'@kestack/auth-toolkit': patch
'@kestack/cli-platform': patch
'@kestack/desktop-platform': patch
'@kestack/devtools-kabuki': patch
'@kestack/kabuki': patch
'@kestack/mobile-platform': patch
'@kestack/monoverse': patch
'@kestack/plugin-accounts': patch
'@kestack/plugin-app-update': patch
'@kestack/plugin-downloads': patch
'@kestack/plugin-haptics': patch
'@kestack/plugin-web-update': patch
'@kestack/replica-toolkit': patch
'@kestack/rpc-toolkit': patch
'@kestack/std-toolkit': patch
'@kestack/web-platform': patch
'@kestack/workbench': patch
'use-effect-ts': patch
---

Dependencies are up to date within their major versions, and the peer ranges start at the versions tested: `effect` `^4.2.2`, `@capacitor/core` and `@capacitor/cli` `^9.2.1`, `electron` `>=45.8.2`, `@tanstack/db` `^1.0.0-rc.1.10`, `@tailwindcss/vite` `^4.3.5`, `@vitejs/plugin-react` `^6.4.0`, `@oxlint/plugins` `^1.99.0`, `better-sqlite3` `13.2.0`, `@sqlite.org/sqlite-wasm` `3.55.0-build1` and `playwright-core` `1.66.1`.

`Codex.watch` shows a session as `ready` before its Run says `Ended`, so a reader that looks right after a Run no longer finds it `running`.

Antigravity's `Ended` has its own type for its `result`, `Answered`, with the token counts agy sends: the agent protocol's types leave them out from 2.16 on.

`motion` is 15, `type-fest` 6 and the fonts from Fontsource 6. An app that uses `motion` itself moves to 15 with these packages, so that there is one copy of it.

**Breaking:** `alchemy` and its `@alchemy.run` packages must be `2.0.0-beta.88`, which needs Effect 4.2. Its first deploy upgrades the Cloudflare state store of the whole account, and older versions of Alchemy then refuse it: update every project that shares the store together.
