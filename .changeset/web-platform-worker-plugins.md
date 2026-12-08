---
'@kestack/web-platform': patch
---

The service worker takes plugins: packages that add their own worker listeners beside the PWA's.

**Minor**

- `runServiceWorker({ plugins })` starts each `WorkerPlugin` once, after the PWA's own listeners. A plugin that throws is logged, and the rest still start.
- `pwa({ plugins })` and `app({ pwa: { plugins } })` take module specifiers. The built-in worker imports each one's default export. An app with its own `src/sw.ts` passes them to `runServiceWorker` instead, and setting both fails the build.
