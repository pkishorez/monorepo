---
'@kestack/connect-app': patch
---

Connect's iOS and Android apps. Each is a Capacitor shell, made with `@kestack/mobile-shell` from one `shell.config.ts`, that loads the live Hub, so a deploy reaches it at once and it works offline after its first launch.

- `pnpm mobile` makes both projects load `connect.kishore.app`, or a PR's preview with `SHELL_URL`; `ios:device`, `ios:sim` and `android:apk` build them.
- It signs in through the system's sheet on its scheme, `app.kishore.connect`, and the Hub reads its `minBuild` through `@kestack/connect-app/shell`.
- iOS lists `kishore.app` among its App-Bound Domains, so the Hub and every app's page run their service workers, and the web view never bounces past its edges.
