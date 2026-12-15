---
status: superseded by [ADR 0005](0005-one-replica.md), with `@kestack/std-toolkit/replica`, the module it was written for
---

# Each Replica is its own Capability, bound to a Store by `Replicas.layer`

One `Replicas` Capability and a runner actor placed under the root made
every page require all Replicas, and a Replica's needs reached the app only
through that actor.

Each Replica is now a Capability of its own: an Actor that reads `Pocket`
requires `Pocket`, and a Read's `uses` carries it into the `data` entry's
type, so a missing one does not compile. `Replicas.layer([Pocket, Ledger],
IdbStore.make())` binds a group of Replicas to one Store; another group may use
another Store, and with none given the `Store` Capability from the app's
Layer is used. The Layer needs what the Replicas' Gates and Strategies need,
and they run with what it was built with.

`at` gives an Instance synchronously, inside a live query's builder, so a
Replica holds its bindings itself. Kabuki builds the app's Layer again
before the last one is gone when a View remounts, and a State's `provides`
may overlap its last life, so a second binding is put on top of the first:
`at` uses the newest, and the one before it comes back once it goes. Fork,
stop and start, and starting over close the old tree before the new one
builds. Two tabs simulated in one process each make their own Replica, as
each browser tab loads its own code.

`at` cannot see which Read or Mutation calls it, so a query, `optimistic` or
`into` that reads a Replica its `uses` does not name compiles. It fails at
run time, plainly: a Read answers a `Failure`, a Mutation a `ReplicaError`,
each naming the Replica to add to `uses`.
