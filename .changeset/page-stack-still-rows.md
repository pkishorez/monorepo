---
'@kestack/connect-plugin': patch
---

A page opened in a `PageStack` no longer jumps sideways. Rows with a `layout` animation on an opened page used to leap right by a quarter of the screen for a frame each time they redrew, such as while a download counted up, because motion measured them as if they sat inside the page under them, which is slid aside. They also jumped while the page was covered or swiped. Pages and what opens over them now animate on their own.
