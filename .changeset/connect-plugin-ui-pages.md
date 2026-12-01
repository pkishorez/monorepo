---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
'@kestack/connect-plugin-video': patch
---

A Plugin UI is pages under `/plugins/<name>`, mounted from one list in the App (ADR 0027). Each Plugin's `ui` door exports `PluginUi.make(contract, { title, icon, page, live, View, replicas, empty })`; the App mounts its root page under the Device, draws it through the list, and names no Plugin anywhere else. Every screen is a URL, so a swipe is Back and the address bar always agrees. A Plugin reads its Instances as data, every Computer of the Account and its Instances on each with no Key, reaches its own API with `PluginUi.rpc(contract).at(instance)`, a typed client or `null` while it cannot be reached, and sends the App nothing: `PluginUi.home` and `PluginUi.status` are the two moves it is lent. The new `@kestack/connect/plugin/ui` holds this kit and `PluginLinks`, which leaves `@kestack/connect/plugin`; `@kestack/connect/plugin/testing` mounts a Plugin UI as the App does. todos lists every Computer's Instances and opens one at `/plugins/todos/<computer>/<name>`; bot opens a chat at its own URL; video opens a video at its own URL. `check:plugins` fails when a Plugin with screens is missing from the App's list.
