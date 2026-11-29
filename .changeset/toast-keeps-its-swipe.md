---
'@kestack/web-platform': patch
---

A swipe on a toast is the toast's alone. `ToastRegion`, and so `Toaster`, is marked `data-zone-gesture="disabled"`, so a Gesture Zone around it never takes a touch that lands on a toast: swiping one away no longer also opens a sidebar or pulls to refresh.
