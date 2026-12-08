# Service-worker plugins are module specifiers the default entry imports

An app adds to its worker (Background Fetch, Background Sync) by naming modules: `pwa({ plugins: ['@acme/downloads/worker'] })`. The built-in entry is generated with one import per specifier and passes each default export, a `WorkerPlugin` (`name`, `start(global)`), to `runServiceWorker({ plugins })`. Each plugin starts once, synchronously, after the PWA's own listeners, so its listeners exist before the browser dispatches anything; one that throws is logged and skipped. The worker build resolves the specifiers from the app's root with the client environment's export conditions, so under `vite dev` a workspace package is read from its `src`, as the page reads it.

## Considered Options

- **Every app writes `src/sw.ts`** — works today, but each app copies the same three lines, and the built-in entry stops being the default for any app that needs one capability.
- **Plugin objects in the Vite config** — the config runs in Node; worker code cannot be passed from there, only named.
- **Hooks into the PWA's router** — would tie every plugin to the router's internals; a plugin adds its own listeners on the global instead, as any worker code would.

## Consequences

An app with its own `src/sw.ts` (or `worker` option) passes its plugins itself; `plugins` beside it fails the build rather than being silently ignored. The Build ID still covers only the Precache and the worker config, so a change to a plugin's code ships as a new `sw.js` under the same Build ID, as a change to `src/sw.ts` does.
