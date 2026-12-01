---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
'@kestack/connect-plugin-video': patch
---

The Connect App is a rail, a nested panel and a page, in web-platform's App Shell: Home, each Plugin and Settings down the rail; Home's Computers with their Instances, a Plugin's own list, or Settings' sections beside it; and the page the link opened. On a phone the rail and the panel are a drawer under the page: swipe right anywhere to open it, follow a link to shut it. Home is a welcome, each Plugin opens on a placeholder of its own, and Settings is a page per section, `/settings/:section`.

A Plugin UI hands the App two Views of its root page in `PluginUi.make`: `View` for the page and `Nested` for its panel. `empty` and `PluginUi.home` are gone, with every Plugin's "Up" Message, and every link in a Plugin is a push.
