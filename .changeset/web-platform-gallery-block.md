---
'@kestack/web-platform': patch
---

The new UI has blocks: whole interactions built from its components, each on its own path, `ui/blocks/<name>`. The first is `ui/blocks/gallery`. `Gallery` holds `GalleryItem`s anywhere on the page: a photo, a card, anything. Pressing one opens them all over the page, and the item flies out of its place into the middle of the screen; closing flies it back, scrolling the page and any list holding it until its place is in view. In between it pinches, double-taps and wheels to zoom, pans with momentum, turns with a two-finger twist, swipes or arrow-keys to the next item, and lifts away with a drag down that follows the finger anywhere. A tap or click shows the Reset and Close controls, the caption and the count, which hide on their own. `index` and `onIndexChange` open, move and close it from the app.

The motion foundations' `SPRING` is quicker: `visualDuration` 0.2, down from 0.5, so the Gallery's flights and swipes settle in about 200ms, as iOS Photos does.
