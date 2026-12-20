---
'@kestack/web-platform': patch
---

**Breaking:** `@kestack/web-platform/config` gives `defineApp`, which an app's `app.config.ts` default-exports: its id, name and url, and its `mobile` and `desktop` parts. It replaces `defineShell` from `shell/config`, and `ShellUpdate` takes the app as `app`.
