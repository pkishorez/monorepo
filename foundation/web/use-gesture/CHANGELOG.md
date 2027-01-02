# @kestack/use-gesture

## 0.0.9

### Patch Changes

- [#180](https://github.com/pkishorez/monorepo/pull/180) [`2a3dde1`](https://github.com/pkishorez/monorepo/commit/2a3dde147ca98d0ffac2954229a4355a079aab10) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - `useSwipe` takes `travel`, for what moves with the fingers: it then acts at 40% of the way with its momentum, or on a 500 px/s flick, and never once the fingers turned back.
  - `useSwipe`, `useSidebar`, `useBackSwipe`, `useForwardSwipe` and `usePullToRefresh` take `onPass`: the fingers crossed the point where letting go will act, or came back over it. It is the moment for a haptic.
  - `GestureProvider` takes `reducedMotion`, for an app with a setting of its own: true and false win over the device's setting.

  **Patch**

  - A sidebar, a back and a forward swipe act at 40% of the way, where they took half.
  - A one-finger touch within 24px of the left edge is always the Back Swipe's, even over a row that swipes right.

  - A `GestureZone` given only `userSelect` lets its text be selected in Chrome and Safari too: its own `-webkit-user-select: none` no longer wins.
  - The README says a `GestureZone` needs a box of its own: iOS lets only a box cancel a touchmove, so a zone with `display: contents` loses its swipes to the browser.

## 0.0.4

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.

## 0.0.3

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `@kestack/use-gesture` now holds all of the web's touch gestures for React, moved here from `@kestack/web-platform/ui/input`.

  **Breaking**

  - Install `react` `^19`, a new peer.
  - The platform-free core is no longer public: `createGestureProvider`, `directionOf`, `wants`, `SLOP`, `Swipe`, `TreeWalk`, `thumbLock` and their types are gone. Use the hooks below.
  - `GestureProvider` is now a React component, not a type.

  **Minor**

  - `GestureProvider`, `GestureZone`, `useGesture`, `useSwipe`, `useSidebar` and `usePullToRefresh`.
  - `useBackSwipe` and `useForwardSwipe` drag a stacked screen away.
  - A gesture sees every finger at its first movement, and can choose its `directions` from them.
  - `useSwipe` takes `reversal` and gives `along` and `furthest`. `useSidebar` takes `stretch`, and a `visualDuration` for a panel that should settle slower than a drawer. `tension` is exported.
  - `/types` gives each hook's options and results.

  **Patch**

  - Velocity is 0 once the fingers have rested for 90 ms.
  - A gesture takes a sideways touch on a scroller that pans only up and down.
  - A long press that fires ends the Gesture, so a row is not swiped under its open menu.
  - A click the page makes as a finger lifts is no longer swallowed.

## 0.0.2

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Touch Source's `sink.pick(direction)` names the zone that would take the Gesture, `{ zone, how }`.

## 0.0.1

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Breaking: the package is now a platform-free core, with no DOM, React or Motion, and no peer dependencies. `createGestureProvider` takes plain finger samples from any touch source; it also exports the `Swipe` rules, `TreeWalk` and the new `thumbLock`. The React bindings (`GestureProvider`, `GestureZone`, `useGesture`, `useSwipe`, `useSidebar`, `usePullToRefresh`) move to `@kestack/web-platform/input`, and `./core` and `./recognizers` are gone.
