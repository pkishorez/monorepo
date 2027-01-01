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

So each main topic ends with a choice: **Go deeper**, or **Next**. Someone who
knows it already goes on. After going deeper, people come back to the same place.
In the sidebar the main topics are in sight and the deeper ones are folded.

How one topic is told:

1. Go in. Say what it is.
2. Back out. What comes from it unfolds, or the next topic is marked.
3. Go into the next one. Never sideways: always back out first, a press in the
   sidebar included.

Also:

- Where there are two answers, both look alike until both are told. Then the one
  not taken turns hollow, and no line leaves it.
- A topic always has the same place, so people learn where things are.
- The camera takes 0.5 to 0.8 seconds, ease in and out.
- One recording for a desktop, where the map goes across, and a phone, where it
  goes down.

### Listening, or going step by step

It is one story with two paces, not a video and a text. A **step** is one
sentence. Either the voice moves it on, or the person does. People choose when it
opens, and can switch at any step without losing their place.

- **Listen**: the voice speaks, each word darkens as it is said, and the parts of
  the picture come in on their own words. It stops at the end of each topic.
- **Step by step**: the whole sentence is there at once, and the same parts come
  in by themselves, one after the other. Nothing moves on until Next.

There is no page to read beside it: text that scrolls away from its picture loses
the parts that come in on a word.

Two kinds of control, kept apart:

- **On the picture, where to go**: any block in sight, the topic above at the top
  left, and the one after at the top right, for someone who knows this one.
- **Below it, how it goes on**: back, play or pause, and on, one sentence at a
  time; the voice, on or off; and a small live map, which shows what is told and
  where you are, and opens the whole map.

Keys: left and right for a step, up for the topic above, space to pause.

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
