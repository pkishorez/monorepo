# A Plugin Server is a Kabuki root Actor

A Plugin Server is a Kabuki app: one root Actor, in its own process
([ADR 0004](./0004-a-plugin-server-runs-in-its-own-process.md)), whose Props
are the Directory. Its Plugin API stays an explicit
`RpcGroup` in its Plugin Contract, never derived from the Actor's Messages.
The Actor owns what lives over time: the Plugin's lifecycle, its background
Workers, and state that is truly in memory, such as Code's running agents.
Calls that only read or write the Plugin's own data go from the handlers
straight to its services, not through the Actor, since that data's truth is
its Std Tables, not the Model. The steps it reports
while Starting, Ready and Failed are read from its State. So every Plugin can
be seen, stepped and time-travelled in the Kabuki DevTools that `ke-connect`
already attaches to.

## Considered Options

- **Plain Effect, an RPC Layer and a Directory stream**: rejected. Simpler
  for a small Plugin, but each Plugin would keep its long-lived state its own
  way, and none could be inspected.
- **Either, chosen per Plugin**: rejected. Two ways to write a Plugin, and
  the Status would have to be reported two ways.
- **Every API and MCP call a Message to the root Actor**: rejected. Each
  write would pass through the Actor only to land in a table, adding a round
  trip and no state.
