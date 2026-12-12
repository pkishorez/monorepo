# One package for the web, with only the hooks at its root

The platform-free core (ADR 0016) was made so a native app on Expo could share the web's gestures. That app is gone (the monorepo's [ADR 0007](../../../../../docs/adr/0007-web-is-the-only-platform.md)), and the split it left behind cost more than it gave: the hooks every app uses lived in `@kestack/web-platform/ui-deprecated/input`, while this package published a core of finger samples, Zone Trees, Swipe rules and a Thumb Lock that only web-platform read. So the package is the web's alone again. Everything the browser needs is here, tied to the DOM, React and Motion: the provider, the zones, the touch source, `useGesture`, `useSwipe`, `useSidebar` and `usePullToRefresh`.

Its root exports only what an app uses: `GestureProvider`, `GestureZone` and the four hooks, with their option and result types. The engine that follows fingers and decides which zone takes a Gesture, the browser's touch source, and the Swipe's rules are internal. `@kestack/web-platform/ui-deprecated/input` passes the same names through, so nothing that imports them from there breaks.

## Considered Options

- **Keep the core public, as a subpath**: rejected. Nothing feeds it but the browser, and every name it exports is one more to keep stable.
- **Keep the hooks in web-platform**: rejected. The gestures are this package's whole subject; web-platform builds on them, as its recipes do.
- **Keep `thumbLock` and `TreeWalk` here**: rejected. `thumbLock` was unused, since the Thumb Picker has its own `useThumbLock`; the Tree Walk is how that picker moves, so it lives with the picker in web-platform.

## Consequences

- An app imports from `@kestack/use-gesture`; `react` is its peer, and `motion` is its dependency.
- The source is one tree under the monoverse `default` preset: the hooks an app reads (`sidebar/`, `pull-to-refresh/`) sit at the top, and what they build on (`shared/gesture`, `shared/swipe`, `shared/direction`) is reached through `shared/`. Laymos, its rules and its stories are gone, and so are `tsconfig.core.json` and the test that kept the core free of the DOM.
- The engine still takes a Zone Tree, so its tests run on a plain tree; the page's is read from the DOM.
