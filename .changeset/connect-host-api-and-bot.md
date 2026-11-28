---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
---

A Plugin Server now asks `ke-connect` what it needs of Connect through the Host API, served on a socket of its own named in `KE_HOST_SOCKET`: `Plugin.self` is this Computer and this Plugin, and `Plugin.directory` streams every Computer of the User with its tunnel URL and Key and each one's Plugins, with their Status and the URLs of their API and MCP. Connect Cloud's Heartbeat answer lists the User's Computers for it, with each Plugin's `about` and whether it has an MCP, from the Plugin Contracts it is given. In fake mode each Plugin Server in the tab gets the same, built from its fake Computer's Heartbeat. The new `bot` Plugin chats with Claude Code on one Computer, using only the Plugin MCPs picked for each chat, on any of the User's Computers; its UI lists the chats of every Computer running it, kept in memory for now. The App is wider, gives a Plugin's screens the full page, and shows an icon for each Plugin.
