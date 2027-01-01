# std-toolkit's pages: the plan

What std-toolkit's pages will say. The form they take, the same for every
package, is in the [docs skill](../../../.claude/skills/docs/SKILL.md). The final
words come later.

## The page for the library

A pitch, told by one scene. The words and the blocks change as you scroll, and
go back as you scroll back.

1. Your app's data, looked after.
2. Say what you keep.
3. Keep it anywhere: change the database, not your code.
4. Change your mind: add a field, and old rows follow along.
5. Let agents help: an edit to a shipped version is refused.

## Big picture

It is made, in
[big-picture/](../src/client/views/package/std-toolkit/big-picture/topics/index.ts),
which holds every sentence. It is for technical people, in simple words. The
topics, with the nested ones in brackets:

- std-toolkit: one way for your app to talk to its database, whichever it is
  - Single table design: where the idea comes from, and our one change to it
    - Table: each row has a place, given by two keys
      - Primary index: a whole group, or one row
      - Secondary index: the same rows, in other groups
    - Entities: each stands alone, and only ids connect them
      - Keyed entity: its schema and its access patterns, side by side
      - Single entity: a schema, and nothing to search for
    - Operations: insert, query, get, update, delete
      - Transaction
  - Pain points: what is hard about single table design
    - Migrations
      - Implicit: a new version of a schema
      - Explicit: a new version of the whole table
    - Joins: by hand, or in the browser
  - Agent ready: the snapshot, and the test before you ship (persistent or
    disposable)

One example runs through it: a to-do app with two projects, Trip and Home. A task is honey, a project leaf, and
the settings sand.

What was checked against the code, and what the sentences are careful about:

- **One kind of thing in a partition is our own choice.** In DynamoDB's single
  table design, a project and its tasks may share one, and that is how you join.
- **The database keeps an index in order, not std-toolkit.** Each time something
  is saved, std-toolkit makes its index keys again. That is all it does.
- **The sort key is the id only in the primary index.** In a secondary index you
  choose its fields. Without a choice, it is the time of the last change.
- **Nothing checks an id that points to another entity.** There is no
  referential integrity
  ([ADR 0008](../../../foundation/toolkits/std-toolkit/docs/adr/0008-entity-references-are-visualization-metadata.md)).
  Delete a project, and its tasks still hold its id.
- **Joins are in `@kestack/replica-toolkit`**, which is built on TanStack DB.
- **Every entity has its own groups.** Its name is part of the partition key, so
  one query never gives back a project with its tasks. Two questions, or a copy.
- **Indexes can be added later.** Setup puts the old rows in a new global index.
  A local one cannot be added to a table in DynamoDB.
- **A single entity has no delete.** It has get, set, update and reset.
- **After a migration the old rows stay** until the next one. That is not an undo:
  setup refuses older code, and what was saved since is not in them. So the voice
  says only that the version before is still there.
- **The snapshot is checked twice.** First by a test, `expectTableShippable`,
  against the file in the repo. The file is updated only when rows already saved
  can still be read; nothing accepts a breaking change. Then against the
  snapshot in the table itself, at setup. A persistent table refuses a breaking
  change there, and a disposable one is emptied.
- **Scale is not mentioned.** It has not been measured.
- **Only ids are unique.** Nothing stops two rows with the same email. It is not
  in the big picture, and belongs in an explainer.

## The workflow

1. **Model.** Tell the agent what you want. Which entities the app has. One
   with a single row, such as settings, or one with many. Then each entity.
2. **Access patterns.** Everything the app will ask, written down first.
3. **Use it in the app.** Each access pattern. No joins: you do the heavy
   lifting, and it is not as declarative as SQL. With TanStack DB or a sync
   engine in the browser it is easy. Transactions.
4. **Deploy.** Choose a database. Choose persistent or disposable. Deploy with
   Alchemy.
5. **Change.** The heart of it, in three sizes.
   - Small: add a field. A shipped version is never edited; add a version. In a
     persistent table an edit is refused, with an error that says so.
   - Medium: a change to an index, such as a renamed field. Every row is gone
     through again, which costs more, as in SQL.
   - Big: a break. A new table version, the most work and the most risk.

## Explainers

The big picture promises three: why a group holds only one kind of thing, how to
look after ids without referential integrity, and how an explicit migration
works. Also: how it scales, what
stops a wrong change, when data can be thrown away, what to do without joins.

## Checked against the code

- The two kinds of table are `persistent` and `disposable`. Never say
  "ephemeral" for a table.
- Say "many tables" and "one table", not "SQL" and "single table":
  std-toolkit also runs on SQLite, which is SQL.
- Alchemy deploys D1 and DynamoDB. SQLite files, Durable Objects and IndexedDB
  are set up when the app starts.
- Moving to another database does not move the rows.
- How far it scales is not proven yet. Measure it before claiming it.
