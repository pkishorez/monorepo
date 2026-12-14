---
'@kestack/connect-plugin': patch
'@kestack/connect-hub': patch
---

A Plugin's page wears the Hub's theme again. Since a Plugin runs only in a Hub frame (ADR 0067), nothing put Web Platform's theme on the page's `<html>`, so it drew with no tokens: no surfaces, the system's font, and black or white by the system's scheme, whatever the Hub showed. The kit now sets the document up before its first draw, on the web and in the phone app alike: it marks the page `data-framed` with no room for the screen's edges until the Host tells its own, names it, and shows the theme it showed last, else the system's. It then follows the Host's `Page`, whose state gains an optional `themeName`, the Hub's own theme by name, such as `paper`, which the page shows when the kit has it. The Hub tells it on every change of its theme or of the system's scheme.
