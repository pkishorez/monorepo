---
'@kestack/web-platform': patch
'@kestack/use-gesture': patch
---

A Stack goes back the moment a swipe lets go, so a second swipe takes the next screen at once, and it holds a second back until the app has moved. With the new `ahead` and `onForward`, a swipe left brings back the screen just gone back from; `useStack()` adds `hasAhead` and `forward()` for a button that does the same. Every Stack screen keeps where it was scrolled, drawn below, ahead or gone back to. The dims behind popups and the Sidebar's drawer are drawn as an image, so iOS 26 Safari no longer paints its status bar and toolbar strip black under them, and on iOS Safari a theme switch fades the new theme in, so the status bar takes its color. The Stale banner has more room, its words in full ink when a refresh fails, and its action as a small pill. `useBackSwipe` takes `springOff`, `onTake` and a `width` function, and takes a screen from wherever it is; the new `useForwardSwipe` is the Back Swipe the other way.
