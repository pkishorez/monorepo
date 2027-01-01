# std-toolkit's pages: the plan

What each part of std-toolkit's documentation is, and what it will say. The
words come later. Every other package follows the same form.

Three parts, each with its own shape.

- **Big picture**: what is this? A tree, from one root to every part.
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

A tree that reads from left to right, and from top to bottom on a phone. It
replaces an earlier idea, a building of blocks: a building can't show a choice.

- It opens on the whole tree, folds into its root, and grows from there. One
  idea breaks into the next.
- The camera tells where to look: in on one part, out to see where it sits, in
  on the next. What is not being talked about is dimmed.
- A thing breaks down in one of two ways, and they look different. **Parts**
  belong together, and every one is explained. A **choice** has "or" between
  its branches: one is explained to compare, then dimmed with a dashed line,
  and we go on along the other.
- A part opens where it stands and shows its picture inside; the tree makes
  room.
- Press any part, in the tree or in the sidebar, to go there. The sidebar has
  the same tree.
- It is not a video. Each moment is a state of the page, and the parts move from
  one state to the next. There is no bar to drag, only 5 seconds back or
  forward. After each part it pulls out, marks the next and waits.
- One recording, two stagings: across on a desktop, down on a phone.

The tree:

- Database
  - Database system
    - _or_ Many tables: as in most of SQL. To compare, and only briefly.
    - _or_ One table: by Rick Houlihan, from the principles of DynamoDB. Our
      road, and the part std-toolkit does.
      - Entities: just one, or many
      - Keys
      - Access patterns: index
      - Versions: evolution, snapshot

Still to work out: the words, and the picture inside each part.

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
