---
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
'@kestack/connect-plugin-video': patch
'@kestack/connect-plugin-code': patch
---

Each Plugin's UI opens its first entry when it is picked, in place of its empty root: todos its first Instance, bot the first chat its list shows, video its first video, and code the first Session its list shows. The route is replaced, so Back never returns to the empty root; a Plugin with nothing yet keeps its "start the first one" page, and code's Project and settings pages stay where they are.
