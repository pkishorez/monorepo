---
'@kestack/web-platform': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-video': patch
---

The Computers panel and pages are calmer and easier to act on.

- web-platform: a `Dock` marked `bar` moves to the page's bar from `md`, its reason beside it, and stays at the foot on a phone. Nested rows brighten their text on hover instead of drawing a wash, and the current row's wash slides faster.
- Connect: in the Computers panel each Instance leads with its Plugin's icon, sorted by Plugin then name, with a dot only when it is starting, stopped or failed, and a container icon when it runs in Docker. A Computer's page puts Add instance in its bar on desktop, an Add on every Plugin, and each Instance's runner and state on its row. Adding an Instance picks the Plugin from tiles with its icon and how many the Computer has. An Instance's status keeps its size through a restart, and its log a fixed height.
- Video: New video sits in the bar on desktop.
