---
'@kestack/use-gesture': patch
'@kestack/web-platform': patch
---

A gesture listener's `captures` and `directions` are now given every finger of the Gesture as it is at the touch's first movement, so a listener can go by how many are down. In the core, `captures(point, pointers)` and `directions(pointers)`. In web-platform's `useGesture`, `captures(point, pointers)`, and `directions` may be a function, `(pointers) => Directions`, as well as a plain list. `useSidebar` reads its finger count from them rather than keeping its own.
