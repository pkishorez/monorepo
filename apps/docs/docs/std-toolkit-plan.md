# std-toolkit's pages: the plan

What each part of std-toolkit's documentation is, and what it will say. The
words come later. Every other package follows the same form.

Three parts, each with its own shape and its own sidebar.

| Part           | Shape                       | Its sidebar    | Answers                 |
| -------------- | --------------------------- | -------------- | ----------------------- |
| **Map**        | A tree that builds itself   | The same tree  | What is this?           |
| **Workflow**   | A timeline of five steps    | The timeline   | How do I work with it?  |
| **Explainers** | One question, three minutes | Small pictures | How does this one work? |

The name **Explainers** is a suggestion, not yet agreed.

The header says only "std-toolkit". The sidebar has the kestack logo on top,
which leads to the homepage, then the library to read about, then the part.

## Map

It starts with everything hidden but the database, and adds one idea at a
time, each opened by the last. The reader can stop, go back, or press any part.

1. A database: what it is, and what we do with it.
2. A database system: what looks after it. It is a lot to take in, so make it
   simpler.
3. Two ways. Many tables, the usual SQL way, only briefly. One table, by Rick
   Houlihan, from the principles of DynamoDB. This is the way we go.
4. How one table works: entities, keys, access patterns, indexes, versions.
5. The whole map, with the part std-toolkit does for you.

## Workflow

After each step the reader chooses: go deeper here, or on to the next step.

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

One question each, in any order: how migrations work, how it scales, what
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
