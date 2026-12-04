---
'@kestack/use-gesture': patch
---

`@kestack/use-gesture` is now the web's touch gestures for React, whole: the provider, zones and hooks moved here from `@kestack/web-platform/ui-deprecated/input`, and the platform-free core is no longer public.

**Breaking**

- The root no longer exports `createGestureProvider`, `directionOf`, `wants`, `SLOP`, `Swipe`, `TreeWalk` or `thumbLock`, nor the types `GestureEnd`, `GestureListener`, `PointerSample`, `PointerSink`, `ZoneTree`, `Directions`, `Finger` and `ThumbLockOptions`. Use the React hooks below instead.
- `GestureProvider` is a React component, not a type.
- It needs `react` `^19` as a peer, and brings `motion` as a dependency.

**Minor**

- `GestureProvider`, `GestureZone`, `useGesture`, `useSwipe`, `useSidebar` and `usePullToRefresh`, moved from `@kestack/web-platform/ui-deprecated/input`, which passes them through so its imports keep working.
- A gesture listener's `captures(point, pointers)` and `directions` see every finger of the Gesture at its first movement, and `directions` may be a function, `(pointers) => Directions`.
- `useBackSwipe` drags a stacked screen off to the right and calls `onBack` past half its width or on a 500 px/s flick, with `springOff`, `onTake` and a `width` function; `useForwardSwipe` is the same the other way.
- `useSwipe` takes `reversal`, which Cancels a release that came back that far, and gives `along`, `furthest` and `release.furthest`. `useSidebar` takes `stretch`, how far past open it gives with capped tension. `tension` is exported.
- `@kestack/use-gesture/types` gives `Pointer`, `Pointers`, `Direction`, and each hook's options and result types, such as `SwipeOptions`, `Sidebar` and `BackSwipe`.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.

**Patch**

- Velocity is 0 once the fingers have rested 90 ms.
- A click the page makes itself, such as `link.click()` as a finger lifts, is no longer swallowed after a touch is released over a link or button.
- A back button tapped on a touch screen takes the screen off again; the tap's own end no longer stopped it.
