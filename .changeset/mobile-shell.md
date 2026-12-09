---
'@kestack/mobile-shell': patch
---

The iOS and Android shells of a kestack app, made from its one `shell.config.ts`.

- `kestack-mobile sync` writes Capacitor's config and the shell's offline page, stamps the config's `build` on the iOS and Android projects, checks them against the config (id, App-Bound Domains, sign-in scheme), and runs `cap sync`.
- The shells load `--url`, else `SHELL_URL`, else the config's `url`.
