# Each Plugin keeps its own data; `ke-connect` only brokers

A Plugin keeps everything it has in its own Std Tables in its Plugin data:
SQLite on the Computer, IndexedDB in fake mode. It offers that data only
through its Plugin API. `ke-connect` passes each call on the tunnel to the
right Plugin Server and knows nothing else of it. Whether a Plugin has
settings, and how they are set, is the Plugin's own business, done in its
Plugin UI. The Status Page draws nothing of it.

## Considered Options

- **`ke-connect` keeps each Plugin's settings**, checked against a schema in
  its Plugin Contract and handed down as Props: rejected. It would make
  `ke-connect` know every Plugin's shape and split a Plugin's state across
  two databases.
