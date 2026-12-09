---
'@kestack/web-platform': patch
---

Three new blocks to compose an app's screen from, and example layouts built with them.

**Minor**

- `ui/blocks/header`: `Header`, `HeaderTitle` and `HeaderActions`. A screen's 52px header row holds whatever the app puts in it, in order, and shows a hairline once something scrolls under it.
- `ui/blocks/page`: `Page`, `Dock` and `useShortcut`. `Page` is one screen: the `Header` it is given, the one element that scrolls, and an optional `Dock`. They work as the App Shell's did, but `Page` takes a `header` instead of `title`, `subtitle` and `end`, and needs no shell around it.
- `ui/blocks/tab-bar`: `TabBar`, `TabBarGroup` and `TabBarItem`. Tabs for a phone: a capsule with a pill under the current tab, which a drag carries, and tabs on their own as circles. The bar holds no state. Each tab is a button, or a router's link through `render`.
- `examples/shells` holds whole layouts built from these blocks and the Sidebar, as Cosmos fixtures: sidebar and header, tabs on a phone and a rail on a desktop, header only, and a sidebar with tabs. They are not exported.
