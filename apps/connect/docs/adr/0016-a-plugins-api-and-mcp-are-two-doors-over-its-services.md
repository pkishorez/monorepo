# A Plugin's API and MCP are two thin doors over its services

> **Status:** replaced by [ADR 0042](./0042-a-plugin-is-tables-actions-and-a-ui.md).

A Plugin's logic lives once, in its server's services, such as `todos`'s
`Todos`. Its Plugin API handlers, for its Plugin UI, and its Plugin MCP
tools, for agents, each translate to those services in a line or two. The
MCP is neither generated from the API nor a caller of it: an agent wants a
snapshot and words it can read, a screen wants streams and typed errors, and
a Plugin such as Code offers agents tools no screen has.

## Considered Options

- **The MCP generated from the API**, each tool one marked RPC: rejected. It
  ties tools one to one to API calls.
- **The MCP handlers calling the API in process**: rejected. A layer that
  adds nothing over calling the services.
