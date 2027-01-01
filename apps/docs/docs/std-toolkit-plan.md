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

The topics, with the deeper ones in brackets:

- std-toolkit
  - Database: what your app keeps, and what looks after it
    - Many tables: as in SQLite. Not taken, and told only briefly.
    - One table: taken, as in DynamoDB. Single table design.
      - Entities (just one, many)
      - Access patterns (keys, index)
      - Versions (evolution, snapshot)

It is made, in
[big-picture/](../src/client/views/package/std-toolkit/big-picture/topics/index.ts).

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
