---
'@kestack/use-gesture': patch
---

`@kestack/use-gesture` now holds all of the web's touch gestures for React, moved here from `@kestack/web-platform/ui/input`.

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
