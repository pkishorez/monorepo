---
'@kestack/use-gesture': patch
---

**Minor**

- `useSwipe` takes `travel`, for what moves with the fingers: it then acts at 40% of the way with its momentum, or on a 500 px/s flick, and never once the fingers turned back.
- `useSwipe`, `useSidebar`, `useBackSwipe`, `useForwardSwipe` and `usePullToRefresh` take `onPass`: the fingers crossed the point where letting go will act, or came back over it. It is the moment for a haptic.
- `GestureProvider` takes `reducedMotion`, for an app with a setting of its own: true and false win over the device's setting.
- `createVelocity` is exported: how fast something is let go of, for an app that carries on a movement itself.

**Patch**

- A sidebar, a back and a forward swipe act at 40% of the way, where they took half.
- A one-finger touch within 24px of the left edge is always the Back Swipe's, even over a row that swipes right.

- A `GestureZone` given only `userSelect` lets its text be selected in Chrome and Safari too: its own `-webkit-user-select: none` no longer wins.
- The README says a `GestureZone` needs a box of its own: iOS lets only a box cancel a touchmove, so a zone with `display: contents` loses its swipes to the browser.
