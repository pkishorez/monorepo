---
'@kestack/web-platform': patch
---

`Watch`, in `./ui/blocks/watch`, is a video's own page, as YouTube's: the video pinned at the top and its details scrolling under it. A swipe down, which the video follows 1:1, its chevron or Escape shrinks it into a mini player at the bottom, above a tab bar, or a small card at the bottom right on a desktop, and the page under it is usable again. A press or a swipe up opens it again, and a swipe down or Close ends it. The same video element plays on through every change. The app keeps `minimized` with `onMinimizedChange`, or leaves it to `defaultMinimized`, and `onClose` runs once the mini player looks gone.
