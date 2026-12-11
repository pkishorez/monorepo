---
'@kestack/use-gesture': patch
---

`@kestack/use-gesture` now holds all of the web's touch gestures for React. The provider, zones and hooks moved here from `@kestack/web-platform/ui-deprecated/input`. The platform-free core is no longer public.

**Breaking**

- Use the React hooks listed under Minor instead of the core. The root no longer exports `createGestureProvider`, `directionOf`, `wants`, `SLOP`, `Swipe`, `TreeWalk` or `thumbLock`.
- Stop importing the types `GestureEnd`, `GestureListener`, `PointerSample`, `PointerSink`, `ZoneTree`, `Directions`, `Finger` and `ThumbLockOptions` from the root. They are gone.
- Use `GestureProvider` as a React component. It is no longer a type.
- Install `react` `^19`. It is now a peer. The package also brings `motion` as a dependency.

**Minor**

- `GestureProvider`, `GestureZone`, `useGesture`, `useSwipe`, `useSidebar` and `usePullToRefresh` moved here from `@kestack/web-platform/ui-deprecated/input`. That path passes them through, so its imports keep working.
- A gesture listener's `captures(point, pointers)` and `directions` see every finger of the Gesture at its first movement.
- `directions` can be a function, `(pointers) => Directions`.
- `useBackSwipe` drags a stacked screen off to the right. It calls `onBack` past half its width or on a 500 px/s flick.
- `useBackSwipe` takes `springOff`, `onTake` and a `width` function.
- `useForwardSwipe` is the same, in the other direction.
- `useSwipe` takes `reversal`, which cancels a release that came back that far.
- `useSwipe` gives `along`, `furthest` and `release.furthest`.
- `useSidebar` takes `stretch`: how far past open it gives, with capped tension.
- `tension` is exported.
- `@kestack/use-gesture/types` gives `Pointer`, `Pointers`, `Direction`, and each hook's options and result types, such as `SwipeOptions`, `Sidebar` and `BackSwipe`.

**Patch**

- Velocity is 0 once the fingers have rested for 90 ms.
- A click the page makes itself, such as `link.click()` as a finger lifts, is no longer swallowed after a touch is released over a link or button.
- A back button tapped on a touch screen takes the screen off again. The tap's own end no longer stops it.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
- A long press that fires ends the Gesture under its finger, so a row that had begun to move is not swiped once its menu is open.
