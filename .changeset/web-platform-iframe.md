---
'@kestack/web-platform': patch
---

`IFrame` (`ui/components/iframe`) shows another page only once it has loaded, so the browser's white frame never shows, as it does on iOS. While the page loads, the box shows a fallback at its center: kestack's animated mark by default, nothing with `fallback={null}`, or any element. When the page loads, the fallback fades out and the page fades in. `KestackLoading`, the default fallback, is exported for use elsewhere.
