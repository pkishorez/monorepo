---
'@kestack/use-gesture': patch
---

Adds `useBackSwipe`, a stacked screen dragged 1:1 off to the right that leaves past half its width or on a 500 px/s flick, unless the finger came back, then calls `onBack`. `useSidebar` takes `stretch`, how far past open it gives with capped tension, where it used to stop dead. `useSwipe` takes `reversal`, which Cancels a release that came back that far from its furthest point (`'reversed'`), and gives `along`, `furthest` and `release.furthest`. Velocity is now 0 once the fingers rested 90ms. `tension` is exported, and each hook's options and result types are in `@kestack/use-gesture/types`.
