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

- std-toolkit: a library between your app and your database
  - Database
    - SQL: you say what you want; tables, and joins
    - NoSQL: many styles, and we care about one
      - Single table design: where the name comes from
        - Table: four tasks, then a key for them: partition key, sort key
          - Index: a question the key cannot answer, and the same rows again
            under another key (global and local)
        - Entities
          - Single entity: no index to think about
          - Keyed entity: schema first, then access patterns (joins, new question)
          - Transaction
        - Change
          - Evolution: the implicit way
          - Snapshot: a changed schema, a new snapshot, the test before you
            ship, and both answers (persistent or disposable)
          - Migration: the explicit way
  - Adapters: the same on every database
  - Limits: no foreign keys, no joins, not for analytics

One example runs through it: a to-do app. A task is honey, a project leaf, and
the settings sand.

What was checked against the code, and what the sentences are careful about:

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

How migrations work, how it scales, what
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
