---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-todos': patch
---

A Plugin is written with `@kestack/connect/plugin`: `Plugin.contract` names its API and says whether it has an MCP and a Plugin UI, and `Plugin.server` puts its services, API handlers and MCP tools together. `@kestack/connect/plugin/node` serves a Plugin Server from its Release, keeping its Std Tables in SQLite; `@kestack/connect/plugin/tab` runs the same server in a browser tab for fake mode, on IndexedDB. A Computer's tunnel now serves the Computer API at `/rpc` (`@kestack/connect/computer`: Report Now, Plugin Statuses, a Plugin's log, Restart) and each Plugin at `/plugins/<name>/<sha256>/rpc` and `/mcp`. A Plugin is Downloading, Starting, Ready or Failed, and a Failed one waits for Restart instead of being started again. Each Report carries every Plugin's Status, which the App lists. Connect Cloud's Worker now serves the App, a Kabuki Start app, beside the Cloud API. The App is built in levels: the Device, the Account signed in on it, then its Plugins, with its Computers beside them for turning Plugins on and reading their Status. A Plugin UI is handed every Computer its Plugin runs on and decides what to do with more than one. The first Plugin is `todos`, which shows one Computer's list at a time and asks which when several run it.
