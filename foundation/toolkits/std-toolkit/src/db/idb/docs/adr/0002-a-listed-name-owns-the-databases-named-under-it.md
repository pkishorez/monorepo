---
status: accepted
---

# A listed name owns the databases named under it with `/`

`IDB.databases` builds every name from its list, `:` between levels, and a
group's `keep` and the root's `tidy` delete every name the list does not
have. A Replica Store names its own databases: `IdbStore.make({ name })`
gives one per Instance, `<name>/<replica>·<key>`. Placed at a level, as one
Store per account is, its databases were not names the list had, so the next
`keep` or `tidy` deleted them. A Replica Key may also hold `:`, so splitting
the whole name on `:` read part of a Key as a level.

A listed name now owns its family: itself and every database named
`<name>/<anything>`. `keep` and `tidy` read a name only up to its first `/`,
keep or delete the family whole, and never read what follows, which is the
owner's to name. `nameOf(name)` on a level gives the full name to hand such
an owner: `IdbStore.make({ name: account.nameOf('replica') })`. So a level
that keeps an id keeps that id's Store, and one that drops it drops the
Store too, without the list knowing a Replica exists.

Since `/` now ends a level, a name, group or id holding it throws, as one
holding `:` does. `nameOf` joins `database` as a name a group cannot take.

Rejected: listing each Replica database in the list (Keys are not known
ahead, and the Store would be named twice); an `IDB.each` option that marks
a name as a prefix (the same rule with a switch to forget); having the Store
prune itself only (a dropped id's Store would stay, since no one opens it
again).
