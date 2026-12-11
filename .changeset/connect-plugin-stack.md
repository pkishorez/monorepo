---
'@kestack/connect-plugin': patch
---

A page opened in a `PageStack` moves as one with its title and buttons. From 768px it is a large page in the middle, over the one it came from, which Escape or a press outside closes. `over` holds an App’s dialogs, drawers and toasts, so they can be pressed while a page is open. `PageShell` has `fill`, for a page whose parts scroll on their own. A page still sliding away never holds up the one under it, which can be swiped or pressed at once. The drawer’s Computers and About swipe.
