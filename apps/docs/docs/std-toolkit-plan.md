# std-toolkit's pages: the plan

What each part of std-toolkit's documentation is, and what it will say. The
words come later. Every other package follows the same form.

Three parts, each with its own shape.

- **Big picture**: what is this? A building, from the ground up.
- **The workflow**: how do I work with it? A timeline of five steps.
- **Explainers**: how does this one thing work? One question, three minutes.

## The page for the library

A pitch, told by one scene. The words and the blocks change as you scroll, and
go back as you scroll back.

1. Your app's data, looked after.
2. Say what you keep.
3. Keep it anywhere: change the database, not your code.
4. Change your mind: add a field, and old rows follow along.
5. Let agents help: an edit to a shipped version is refused.

Then "Start here", with a card for each part: a quiet picture, its name and one
line.

The header says only "std-toolkit". The sidebar has the kestack logo on top,
which leads to the homepage, then the library to read about, then the three
parts, which fold. One is open at a time. A folded part that holds the page
being read still shows that one entry: you are here.

## Big picture

A building, never broken down further: a database as the foundation, one table
on it, then entities, access patterns and versions side by side, and your app
on top.

- The same building is on the library's page, is the first frame of the
  explanation, and is where a reader picks what to learn: press a block to step
  inside. After a block the building comes back, with the next one marked. It
  never goes on by itself.
- It is not a video. Each moment is a state of the page, and the blocks move
  from one state to the next. There is no bar to drag, only 5 seconds back or
  forward.
- One voice, two stagings. On a desktop the building steps aside and the idea
  opens beside it. On a phone the block becomes the ground, and the idea stands
  on it.

What the blocks say:

1. **Database.** What it is, and what we do with it. A database system looks
   after it. Two ways to arrange it: many tables, the usual SQL way, only
   briefly, or one table, by Rick Houlihan, from the principles of DynamoDB.
   This is the way we go.
2. **One table.** Everything in one place, each row with a key.
3. **Entities.** Many of a thing, or just one.
4. **Access patterns.** The questions, and the index behind each.
5. **Versions.** Evolutions, and the snapshot that refuses a wrong change.

Still to work out: how each block looks inside, and how one turns into the next.

## The workflow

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
