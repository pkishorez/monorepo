---
'@kestack/web-platform': patch
---

`IFrame` (`ui/components/iframe`) shows another page only once it has loaded, so the browser's white frame never shows, as it does on iOS. While the page loads, the box shows a fallback at its center: kestack's animated mark by default, nothing with `fallback={null}`, or any element. When the page loads, the fallback fades out and the page fades in. `KestackLoading`, the default fallback, is exported for use elsewhere.

The fallback no longer blinks: a page ready within 100 ms just fades in, and a fallback that shows stays 300 ms at least. `ready` says when the page has drawn, for a page that tells the app so, in place of its `load`; set back to `false`, the page hides again, as while it reloads.
