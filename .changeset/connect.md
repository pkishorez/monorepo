---
'@kestack/connect': patch
---

**Breaking**

- **Breaking:** the package is a new program, the Launcher. The `ke-connect` command and its Plugins are gone, and a computer set up with `ke-connect` is not carried over: run `npx @kestack/connect` on it and sign in.

**Minor**

- `npx @kestack/connect` signs a computer in, downloads Connect, and keeps it running in the background and up to date. `status` says how it is doing, and `stop` stops it.
- A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and says why.
- A User may stop a computer and start it again from Connect. It stays signed in.
- The Launcher keeps each User's files apart. `--folder`, or `KESTACK_HOME`, runs one more, wholly separate Launcher.
