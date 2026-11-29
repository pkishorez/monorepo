---
'@kestack/use-gesture': patch
'@kestack/web-platform': patch
---

`@kestack/use-gesture` is now the web's touch gestures, whole: `GestureProvider`, `GestureZone`, `useGesture`, `useSwipe`, `useSidebar` and `usePullToRefresh` moved here from `@kestack/web-platform/ui-deprecated/input`, and are all its root exports. The only types it exports are `Pointer`, `Pointers` and `Direction`, at `@kestack/use-gesture/types`; a hook's options and result are inferred where it is called. Its platform-free core is no longer public: `createGestureProvider`, `directionOf`, `wants`, `SLOP`, `Swipe` and `thumbLock` are gone from the root, and `TreeWalk` moved into web-platform's Thumb Picker. It now needs `react` as a peer and brings `motion` with it. `@kestack/web-platform/ui-deprecated/input` still exports the six, passed through from `@kestack/use-gesture`, so imports of them from there keep working; it no longer exports the gesture types, such as `SwipeOptions` and `GestureState`.
