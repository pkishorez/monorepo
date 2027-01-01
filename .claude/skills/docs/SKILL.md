---
name: docs
description: How the docs website explains a package. The form of a library's page, the big picture, the workflow and the explainers, and the rules for their words, voice, pictures, movement and colours. Use before writing, designing, building or reviewing anything in apps/docs, before adding a package to it, and when the user talks about a big picture, a topic, the map, a workflow, an explainer or the voice. For a README use docs/readme-conventions.md instead.
---

# Docs

The docs website is for people. Pictures and a voice do the telling, with as
few words on the screen as possible. Every package is explained in the same
form, so someone who knows one knows how to read the next.

**Simple beats everything else.** Simple words, simple pictures, one idea at a
time. When a sentence or a picture has to be worked out, make it plainer. When
it can go, take it out.

What a package's pages say is in its own plan, such as
[std-toolkit-plan.md](../../../apps/docs/docs/std-toolkit-plan.md). This skill
holds only what is the same for all of them. How the site is built is in its
[README](../../../apps/docs/README.md).

**What is made.** The big picture, with std-toolkit as the model to copy. std-toolkit
has a landing page too. The workflow and the explainers are not designed yet.

## A package's pages

| Part             | Answers                       | Shape                                  |
| ---------------- | ----------------------------- | -------------------------------------- |
| **Landing page** | What is it, in words?         | An article to read from start to end   |
| **Big picture**  | What is it, in pictures?      | A map you travel through, with a voice |
| **The workflow** | How do I work with it?        | A timeline of a few steps              |
| **Explainers**   | How does this one thing work? | One question each, about three minutes |

- The landing page is an article, for someone who would rather read than watch. It
  explains the whole package from start to end in about five minutes, so it needs
  nothing from the other parts. Its title asks what the package is, and the first
  sentence answers.
- Every section is one question, in the order a reader would ask them: why you
  need it, how it works, one idea at a time, what stops mistakes, and what it does
  not do. Two to four short paragraphs each. A new word is bold once, where it
  is explained. It follows the rules in [Words](#words), and has no code.
- It looks like a good blog post. One narrow column of about 65 characters, text
  of 17px in near-full ink with 1.7 between lines, a title of 40px, and section titles of
  22px that sit close to their text with a lot of room above. Only captions are
  grey. No boxes around words, no cards to press, no coloured panels.
- Between the words is a small drawing, when it shows something the words cannot:
  plain tables, boxes and lines, never a picture from the big picture. It is a
  raised sheet (`lit`), with light on its top edge and soft shadows, straight on the page
  with nothing behind it. Its words line up with the text. Colour only where it means something.
- A drawing plays **once**, when it comes into sight, in three or four clear steps,
  and then stays as it ends, with everything to compare in sight. Nothing loops while
  someone reads. A small button plays it again. Under reduced motion it is there
  as it ends. One line under it says what to see. The words never move.
- What a page says is in the package's `landing/story.tsx`, made of `Section` and
  `Figure` from `shared/landing/`. `Figure` counts the steps, and a scene only draws
  the step it is given. The page ends with where to go next.
- The header has only the package's logo and name, and leads to the landing page.
- The sidebar has the kestack logo, which leads to the homepage, then the
  library to read about, then four entries: Home, which is the landing page, Big
  picture, The workflow and Explainers. Nothing unfolds there. What is inside a part is in the list on its
  bar, and every part with a voice plays on that same bar.
- One font, web-platform's Inter, for the pages, the pictures and the sentence.
  Only the homepage has a headline font of its own.
- The title of an explainer is its question.

## The big picture

The forest, not the leaves. It gives someone the words, and shows how they
belong together. How to use each one is the workflow's job.

- Say what the package gives you, and stop there. Something it is not about,
  such as how SQL works, gets one sentence at most, and only to show a contrast.
- Tell the few ideas that matter well, each with all its steps. Every other
  detail is left out, or is an explainer.
- Say where an idea comes from, and what was changed from it.
- Say what hurts too, then what the package does about it.

### A tree of topics

Everything is a **topic**: a name, a colour, a picture and a few sentences.
Every topic is the same plain block. There are no frames and no other kinds.

| Topic       | What it is                            | Where it is                                            |
| ----------- | ------------------------------------- | ------------------------------------------------------ |
| **Child**   | A part that a topic breaks down into  | Below it on the map, joined by a line                  |
| **Sibling** | Another part, or choice, of one topic | Beside it. Three at most                               |
| **Nested**  | More about the same thing             | Inside the open block, only its name. Never on the map |

One question decides between child and nested: **can you follow the rest
without it?**

- No: it is a child, and always told, in two or three sentences.
- Yes: it is nested, and told only when someone picks it. It is an explainer,
  and the list of explainers has it too.

There is one level of nesting. A nested topic that needs its own is a child.

Another question decides between a child and a **part of the same picture**: is
it a _kind_ of the topic, or something the topic _has_?

- A kind is a child: a keyed entity is a kind of entity.
- What a thing has stays inside its block, side by side in one picture: a keyed
  entity has a schema and access patterns. Tell one part to its end, then the
  other, then show both together.

Where there are two answers to one problem, each is a topic, and both look
alike. Say how they **differ**, never which one is better, easier or more
powerful: that is an opinion, and the reader has their own.

### How the map moves

The camera never zooms. A block grows, and the map makes room.

1. **Grow.** The block being told grows where it stands. Its siblings move
   aside and what is below moves down, and both fade back. Its picture comes as
   the voice starts.
2. **Shrink.** It goes back to a small block, so the whole map so far is in
   sight for a moment.
3. **Go on.** The camera slides to the next block, and that one grows.

- The lines between blocks never go away, and stay on their blocks as they move.
- The children of the open block wait below it in grey. Each gets its colour on
  the word that names it. Nothing further down is shown.
- A nested topic lifts out of its name, over the open block, and goes back into
  it. The map does not move.
- The map is a real tree that grows down, on a phone and on a desktop. Children
  sit close under their parent, which stands over their middle. When new
  children need room, the blocks beside them glide aside. A line always goes
  straight down to a child, never around another block.
- Only the last sentence makes the map smaller, so all of it fits.

The story is the tree, read from top to bottom. A sentence is said in one of
three places: **inside** the open block, which says what it is; **back** on the
map, which says why there is a next one, at most once; or **open**, on the map
with its children, which says what it is made of. Nobody writes an order, a
camera move or a time by hand. The last sentence is said over the whole map.

### What is shared, and what is free

The line between them is the most important rule of the code.

| Shared by every package: `shared/big-picture/` | Owned by each topic: its own folder     |
| ---------------------------------------------- | --------------------------------------- |
| Playing the voice, and what comes next         | Its sentences                           |
| Growing, shrinking and going on to the next    | Its **film**: what happens in its block |
| The block around a film, and its name          | What the colours in that film stand for |
| The map, small and open                        | The topics under it                     |

- A film may show anything, in any way. The shared part only tells it which
  words have been said, and never looks inside.
- Something only one topic needs stays in that topic. Never add a setting to
  the shared part for one film.
- `shared/film/` is a small box of pieces a film may use: a part that
  glides and fades, a slab, a row of cells, a sheet, a database drum, a question,
  words, a line, a spotlight, an arrow, a tick, a cross, a shake. A film that needs
  something else draws it itself.

### How it plays

- It plays by itself, from the first topic to the last, and after a nested topic
  goes on where it was. Each idea gets time to land:
  1. The voice ends, and everything stands still for about half a second.
  2. The map moves.
  3. The voice comes back while the block is landing, 1.3 to 1.5 seconds after
     it ended. Two sentences in one block are about 0.8 seconds apart.
- Silence at either end of a clip is not played, and the pauses inside a
  sentence are kept.
- **One bar** under the sentence holds every control. On the left is the topic,
  its colour and its name, which opens the map. On the right are 5 seconds back,
  play or pause, and 5 seconds on. Nothing is at the top, and the picture is not
  pressed.
- **The topic on the bar changes smoothly**: its colour turns into the next one,
  and its name rolls up as the story goes on and down as it goes back.
- **The bar is the progress** of the whole story. It fills softly, as the topic's
  row in the list does. There is no line, no dots and no times.
- A press is a press. A drag, from anywhere on the bar, moves the story from
  where it is, by as much as the finger moves. The name, the sentence and the
  picture follow it, and the voice waits until it is let go.
- Skipping and dragging cross from one topic to the next, both ways.
- **A picked topic arrives** as it does in the story: the map as the sentence
  before it left it, and then the move into the topic. So its first sentence has
  to make sense to someone who did not hear the one before.
- **The open map** is a compact list that grows out of the topic on the bar, its
  rows in line with it. The picture and the sentence go soft behind it and play
  on, and every button stays clear.
  Picking a topic closes the list and starts the voice there. The name, a
  press beside the rows, or Esc closes it. Space pauses.
- At the end the whole map stays in sight.
- One recording serves a phone and a desktop.

## The workflow

Steps in the order someone takes them, on a timeline. After each step the
reader chooses: more about this one, or on to the next. Its player is not designed
yet.

## Explainers

One question each, in any order, grouped by why someone asks. Its player is not
designed yet.

## Words

- **Simple technical English.** Short sentences, twelve words or fewer where it
  can be. One idea in each. Everyday verbs: keep, find, ask, add, change.
- A new word is explained in the sentence that brings it: "An entity is one kind
  of thing."
- One example runs through a whole package, such as a to-do app, and its things
  look the same in every picture.
- Start a topic straight with its substance. Only its last sentence may lead
  on. No "hey", no "next we will look at".
- Each sentence builds on the one before. If one can go, it goes. Read two
  neighbours aloud: when the second could stand anywhere, it is not joined yet.
  Words such as "so", "that is because" and "to find them in another way" join.
- Ask the question before the answer: what a task holds, then how you will want
  to find it, and only then the word "access pattern".
- The same word for the same thing everywhere.
- No code on the screen in a big picture.
- Everything said is true. Check it against the package's code first, and
  write what you checked in the package's plan. What is not proven, such as how
  far it scales, is measured before it is claimed.

## Telling a topic

**Close the loop.** A topic answers one question, and is complete when it ends.
It uses only words that were explained before it, and no later topic explains
it again. When a sentence needs a second new idea, that idea is a topic of its
own.

**Show the data before you talk about it.** Say what the things are, and give
every column its name, before a sentence uses one: first the projects and their
tasks, then "the partition key is the project". Nobody should have to guess
what a value stands for.

**Where it gets complicated, say the idea and stop.** One or two sentences that
make it clear, then "this gets an explainer of its own", and what to remember
for now. Write the promised explainer in the package's plan.

Assume the reader knows nothing about it. A topic is a small story, not a list
of its parts:

1. **Start with what is there**, something the reader already knows: a table
   with four tasks.
2. **Show the problem**: a question it cannot answer well, or what goes wrong.
3. **Bring the new thing**, and name it only now.
4. **Show that it works**: ask the same question again.

- Follow the same few things from the first sentence to the last, with real
  names in them. Never a picture of grey boxes that could be about anything.
- Show each step between one state and the next. When something is compared, both
  are in the picture, side by side. When there is a choice, show both outcomes.
- What is **changed or new** looks different: plum, with a dashed edge, until it
  is accepted.
- What **does not work**, is missing or is refused turns rose, shakes once and
  gets a cross. First show that it fails, and only then what solves it.
- Before you record, look at one still of every sentence. Cover the words: if the
  picture alone does not say it, draw it again. Then ask what someone would want
  to know next, and whether the story answers it.
- When a picture is full, make the story longer, never the things smaller.

## Voice

- One voice for every package: **Enceladus**, soft, calm and unhurried.
- One clip for each sentence, with a time for every word, so changing one
  sentence means recording one sentence.
- Listen to both ends of every new clip: no word cut off, no stray sound.
- No breaths. The voice breathes in before it speaks, and the recorder makes each
  one silent, so nothing but words is heard.
- Never put a key for the voice service in the repo, in a log or in a reply.

## Pictures and movement

- What is said is what moves, on the word that says it. Nothing moves for show.
- A thing keeps its shape and its place. What becomes something else glides
  into it, so the eye never has to look for it again.
- Every move starts slow, goes fast, and stops slow: about 0.9 seconds inside a
  film and 1.5 for going in or out. No springs and no bounce. The one shake, for
  what does not work, takes half a second.
- Inside a picture, a move starts just before the word it belongs to, so its fast
  middle falls on the word.
- Words that change fade from one to the other, and so does a dashed edge that
  becomes solid. Nothing is swapped from one frame to the next.
- What moves passes over what stays, never behind it. What is done fades where it
  is: it does not travel back.
- One thing takes the place of another by becoming it: the same block changes its
  size, its colour and its words.
- A topic starts with its first picture, never with a flash of its last one.
- Few things at once, with room around them. When it feels tight, take
  something out before making anything smaller.
- A name never leaves its block and never crosses its own picture. One that
  needs two lines moves into one line, and never jumps.
- New blocks slide out from behind the one they belong to, solid, never over
  each other, and get their names once they are clear.
- What the picture leaves fades early, so no cut-off words pass the edge.
- Nothing on the page shifts when a sentence or a button changes.
- HTML and SVG, moved with Motion. 3D is for the homepage only.
- The words in a film keep `geometricPrecision`: without it, a browser measures
  every word again each time a picture grows, and a phone drops frames.
- With reduced motion, nothing travels: one picture fades into the next.

### Pointing at things

These are for every film, whatever page it is on. There are two ways to point,
and each has one job.

| Use           | When the voice             | How                                                         |
| ------------- | -------------------------- | ----------------------------------------------------------- |
| **Spotlight** | explains one thing         | A ring around it, and everything else fades back            |
| **Arrow**     | says how two things belong | Both are lit, then one arrow is drawn from one to the other |

- One at a time. A spotlight goes before an arrow comes, and the other way
  round.
- An arrow is for a relation that stands still. When a thing itself travels
  from one place to the other, its movement says it: no arrow.
- A spotlight goes around a thing: a block, a row, a table. Never around a word.
- No marker: no underline, highlighter or hand-drawn circle. It does the
  spotlight's job a second time, and two ways to say "look here" confuse.
- Nothing is pointed at when only one thing is in the picture.
- Each goes as soon as the voice moves on.

## Colours

- Two themes, light and dark, both warm. Never pure black or pure white behind
  a page. A theme changes the shades and never which colour something has.
- There are eight: `clay`, `honey`, `leaf`, `ice`, `sand`, `plum`, `rose` and
  `stone`, each strong and soft, in `shared/colours/`. Use only these, by name, never a
  value of your own. `rose` is only for what fails, is missing or is refused.
- **On the map** a topic has one colour, the same in the list and around its
  film. Topics side by side differ.
- **In a film** colours have their own meaning, its vocabulary. Write it at the
  top of the film, such as `{ task: 'honey', project: 'leaf' }`, and use each
  colour for that thing only, from the first word to the last. Three or four
  are enough. The next film may start again.
- Words: 4.5:1 against what is behind them, or 3:1 when large.
- Buttons, sidebars, dialogs and menus are web-platform's. What is missing there
  is added there, never drawn here.

## Where it is

```
apps/docs/src/client/views/
├── shared/
│   ├── colours/        the eight colours, in both themes
│   ├── film/           pieces a film may use
│   └── big-picture/    what every big picture shares
│       ├── story/        the order things are said in, and what is in sight
│       ├── stage/        the blocks, and moving between them
│       └── player/       the voice, and the list of topics
└── package/
    ├── big-pictures.ts   which packages have one
    └── std-toolkit/big-picture/
        ├── topics/       one folder a topic, nested as the map is
        │   ├── index.ts          name, colour, sentences, topics under it
        │   ├── film.tsx          what happens inside
        │   ├── single-table-design/   table/, entities/, operations/
        │   ├── pain-points/           migrations/, joins/
        │   └── agent-ready/
        ├── end.ts        the last sentence
        └── voice/        one clip a sentence, and voice.json: made, never typed
```

To move a topic, move its folder. To remove one, delete its folder and its line
in the topic above.

### Add a topic

1. Make its folder under the topic it belongs to, with an `index.ts`, and add
   it there: to `topics` when it is a child, to `nested` when it is nested.
2. Write its sentences: `inside`, and `back` and `open` when they are needed.
   Mark the words that move something, as in
   `'To answer a question, you [join] them again.'`. Where the mark needs
   another name, write `[many tables|kinds]`. In `back` and `open`, a mark
   with a topic's id, such as `[access patterns|access-patterns]`, gives that topic its colour.
3. Make `film.tsx`. `reached('join')` is true from that word on. Something is
   in the picture from the first words, never an empty card. It is drawn on
   400 by 320, with text of 14 or larger.
4. Record what is new, in `apps/docs`:
   `OPENROUTER_API_KEY=… WHISPER_PYTHON=… pnpm generate:voice std-toolkit`. It
   records only sentences that changed, and deletes clips no longer said. It
   needs a Python with Whisper in it.
5. `pnpm -F docs test` fails on a sentence with no recording, a marked word no
   film uses, and a word a film waits for that nobody says.

### Add a package

Copy the shape of `std-toolkit/big-picture/`, and add one line to
`big-pictures.ts`. Nothing in `shared/big-picture/` should have to change. If
it does, say why first.

## Before it is done

1. Record it, and look at every move frame by frame, on a phone and on a desktop, in both themes.
2. Look at the moments in the middle of a move, not only its ends: that is
   where words leave their blocks.
3. Play it from start to end without touching it. Then jump about on the map
   while it plays.
4. Listen on a real iPhone: sound starts only after a tap.
5. Check it on a slow phone: it never drops below 60 frames a second.
