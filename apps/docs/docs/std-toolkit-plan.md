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

A map that unfolds one step at a time, and is seen whole only at the end. It is
a tree of **topics**. Every topic is the same plain block: there are no frames
and no other kinds.

What is in sight, always the same rule:

- The topic you are at, and the topics that come straight from it.
- Where you came from, and what stood beside it, very faint.
- Nothing else. A block that has more only says how many topics it holds, and
  they unfold out of it when you get there.

How far it goes. A tree can go on for ever, so a person decides where the big
picture stops, with one question: **can you follow the next topic without this
one?**

- No: it is a **main topic**. It is always told, in two or three lines.
- Yes: it goes **deeper**. It is never told unasked.

So it plays by itself from the first main topic to the last, with a short rest
between them. A deeper topic is told only when someone picks it on the map. After
it, the picture zooms out and goes on with the next main topic. In the sidebar the
main topics are in sight and the deeper ones are folded.

How one topic is told:

1. Go in. Say what it is.
2. Back out. What comes from it unfolds, or the next topic is marked.
3. Go into the next one. Never sideways: always back out first. Only a topic
   picked by hand, on the map or in the sidebar, fades straight in.

Also:

- Where there are two answers, both look alike until both are told. Then the one
  not taken turns hollow, and no line leaves it.
- A topic always has the same place, so people learn where things are.
- The movement is as slow and soft as the voice. The camera takes about 1.4 to
  1.8 seconds, ease in and out, and moves in the quiet between two sentences.
- A topic starts straight with its substance. Only its last line may lead on to
  the next one.
- One recording for a desktop, where the map goes across, and a phone, where it
  goes down.

### Two controls

The voice is the only way through it. There are no steps, no arrows and no text to
read instead, and the picture itself is not pressed.

- **Play or pause.**
- **The map button**, at the top: a miniature of the map beside the name of the
  topic. The block being told fills as it goes, and a told one stays filled.

The map button never pauses the voice. It lays the list of topics over the
picture, which goes soft behind it and plays on, with the sentence and the pause
button still clear below. The rows are compact, open and fold as in the sidebar,
and the one being told fills as it goes. Picking one closes the list and starts
the voice there. The button, a press beside the rows, or Esc closes it.

At the end the whole map stays in sight, and nothing opens over it.

### Words while things move

- A name never leaves its block, and never crosses its own picture: it is at the
  top before the picture comes in.
- A name that needs two lines in a small block walks into one line as the block
  grows, and never jumps.
- New blocks slide out from behind the one they belong to. They are solid, never
  lie over each other, and get their names once they are clear.
- What the picture leaves fades early, so no large, cut-off words pass the edge.

Keys: space to pause, Esc to close the map.

The map, with what goes deeper in brackets:

- std-toolkit
  - Database (data, database system)
  - Tables
    - Many tables: as in most of SQL. Not taken, and told only briefly.
    - One table: taken. By Rick Houlihan, from the principles of DynamoDB.
      - Entities (just one, many)
      - Access patterns (keys, index)
      - Versions (evolution, snapshot)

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
