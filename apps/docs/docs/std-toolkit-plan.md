# std-toolkit's pages: the plan

What each part of std-toolkit's documentation is, and what it will say. The
words come later. Every other package follows the same form.

Three parts, each with its own shape.

- **Big picture**: what is this? A map you go into, one topic at a time.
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

A map of a few blocks that fits on one page, across on a desktop and down on a
phone. Looking at it alone tells how std-toolkit is put together.

Its words, the same on the map, in the sidebar and in what is said:

- **Topic**: one idea. A solid block. It may hold smaller topics, and the block
  says how many.
- **Comparison**: a question with more than one answer. A frame around its ways.
- **Way**: one answer. One is marked **our way**, and the map goes on from it.
  The others are there to compare, and are dimmed.

How it moves, in the manner of Prezi:

- It opens on the map. The small topics are not on it: they are inside their
  block, and show only when the camera goes in.
- The camera goes into a block, then into each small topic in it, then back out
  to the map, where the next block is marked. There it waits.
- The blocks never change place, so people learn where things are.
- In a comparison neither way is marked until both are explained.
- Press any block, on the map or in the sidebar, to go in.
- The sidebar has the same map as a list. A topic's small topics show only while
  you are in it.
- It is not a video. Each moment is a state of the page. There is no bar to drag,
  only 5 seconds back or forward.
- One recording for a desktop and a phone.

The map:

- Database: data, database system
  - How many tables? (comparison)
    - Many tables: as in most of SQL. To compare, and only briefly.
    - One table: our way. By Rick Houlihan, from the principles of DynamoDB.
      - Entities: just one, many
      - Access patterns: keys, index
      - Versions: evolution, snapshot

Still to work out: the words, and the picture inside each topic.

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
