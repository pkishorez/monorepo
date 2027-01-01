---
name: docs
description: How the docs website explains a package. The form of a library's page, the big picture, the workflow and the explainers, and the rules for their words, voice, pictures, movement and colours. Use before writing, designing, building or reviewing anything in apps/docs, before adding a package to it, and when the user talks about a big picture, a topic, the map, a workflow, an explainer or the voice. For a README use docs/readme-conventions.md instead.
---

# Docs

The docs website is for people. Pictures and a voice do the telling, with as
few words on the screen as possible. Every package is explained in the same
form, so someone who knows one knows how to read the next.

Understandable beats impressive. When a picture is clever but has to be worked
out, make it plainer.

What a package's pages say is in its own plan, such as
[std-toolkit-plan.md](../../../apps/docs/docs/std-toolkit-plan.md). This skill
holds only what is the same for all of them. How the site is built is in its
[README](../../../apps/docs/README.md).

**What is made.** The big picture, with std-toolkit as the model to copy. The
landing page is still a title and three cards, and the workflow and the
explainers are not designed yet.

## A package's pages

| Part             | Answers                       | Shape                                  |
| ---------------- | ----------------------------- | -------------------------------------- |
| **Landing page** | Why would I want it?          | A pitch that changes as you scroll     |
| **Big picture**  | What is it?                   | A map you travel through, with a voice |
| **The workflow** | How do I work with it?        | A timeline of a few steps              |
| **Explainers**   | How does this one thing work? | One question each, about three minutes |

- The landing page is one scene whose words and blocks change as you scroll,
  and go back as you scroll back. It ends in **Start here**: a card for each of
  the other three.
- The header says only the package's name.
- The sidebar has the kestack logo, which leads to the homepage, then the
  library to read about, then the three parts. One part is open at a time. A
  folded part that holds this page still shows that one entry: you are here.
- The title of an explainer is its question.

## The big picture

The forest, not the leaves. It gives someone the words, and shows how they
belong together. How to use each one is the workflow's job.

### A tree of topics

Everything is a **topic**: a name, a colour, a picture and a few sentences.
Every topic is the same plain block. There are no frames and no other kinds.

A person decides where the big picture stops, with one question: **can you
follow the next topic without this one?**

- No: it is a **main topic**, and always told, in two or three sentences.
- Yes: it is a **deeper topic**, and told only when someone picks it.

Where there are two answers to one problem, each is a topic. Both look alike
until both are told. Then the one not taken turns hollow, and nothing leaves it.

### The three places a sentence is said

| Place      | What is in sight                      | What it is for                       |
| ---------- | ------------------------------------- | ------------------------------------ |
| **Inside** | The topic alone, with its picture     | What it is                           |
| **Back**   | The topic above it, and its topics    | Why there is a next one. At most one |
| **Open**   | The topic, with its own topics around | What it is made of, before going in  |

The story is the tree, read from top to bottom: inside, back, open, then each
main topic in turn. Nobody writes an order, a camera move or a time by hand.
The very last sentence is said over the whole map.

What else is in sight: where you came from and what stood beside it, very
faint, and nothing at all while inside. A block that holds more only says how
many topics it has.

### What is shared, and what is free

The line between them is the most important rule of the code.

| Shared by every package: `shared/big-picture/` | Owned by each topic: its own folder     |
| ---------------------------------------------- | --------------------------------------- |
| Playing the voice, and what comes next         | Its sentences                           |
| Going in, out and on to the next               | Its **film**: what happens in its block |
| The block around a film, and its name          | What the colours in that film stand for |
| The map, small and open                        | The topics under it                     |

- A film may show anything, in any way. The shared part only tells it which
  words have been said, and never looks inside.
- Something only one topic needs stays in that topic. Never add a setting to
  the shared part for one film.
- `shared/film/` is a small box of pieces a film may use: a sheet, a part that
  glides and fades, a slab, words, a line. A film that needs something else
  draws it itself.

### How it plays

- It plays by itself, from the first main topic to the last, like someone
  talking: a tenth to a quarter of a second between two sentences, also from
  one topic to the next. Silence at either end of a clip is not played. After a
  deeper topic it goes on with the next main one.
- **Two controls**, and no more: play or pause at the bottom, and the map at
  the top. No steps, arrows or time slider, and the picture is not pressed.
- **The map button** is a miniature of the map beside the topic's name. The
  block being told fills as it goes, and a told one stays filled.
- **The open map** is a compact list over the picture. The picture goes soft
  behind it and plays on, with the sentence and the pause button still clear.
  Picking a topic closes the list and starts the voice there. The button, a
  press beside the rows, or Esc closes it. Space pauses.
- At the end the whole map stays in sight.
- One recording serves a phone and a desktop. Only the place of each topic
  differs: across on a desktop, down on a phone.

## The workflow

Steps in the order someone takes them, on a timeline. After each step the
reader chooses: go deeper here, or on to the next. Its player is not designed
yet.

## Explainers

One question each, in any order, grouped by why someone asks. Its player is not
designed yet.

## Words

- Start a topic straight with its substance. Only its last sentence may lead
  on. No "hey", no "next we will look at".
- Each sentence builds on the one before. If one can go, it goes.
- Plain words, and the same word for the same thing everywhere.
- No code on the screen in a big picture.
- Everything said is true. Check it against the package's code first, and
  write what you checked in the package's plan. What is not proven, such as how
  far it scales, is measured before it is claimed.

## Voice

- One voice for every package: **Enceladus**, soft, calm and unhurried.
- One clip for each sentence, with a time for every word, so changing one
  sentence means recording one sentence.
- Listen to both ends of every new clip: no word cut off, no stray sound.
- Never put a key for the voice service in the repo, in a log or in a reply.

## Pictures and movement

- What is said is what moves, on the word that says it. Nothing moves for show.
- A thing keeps its shape and its place. What becomes something else glides
  into it, so the eye never has to look for it again.
- Go in, back out, go into the next. Never sideways between far topics. Only a
  topic picked by hand fades straight in.
- Every move starts slow, goes fast, and stops slow: about 0.9 seconds inside a
  film and 1.5 for going in or out. No springs and no bounce.
- A move starts just before the word it belongs to, so its fast middle falls on
  the word. The next sentence starts while the last move is still landing.
- Few things at once, with room around them. When it feels tight, take
  something out before making anything smaller.
- A name never leaves its block and never crosses its own picture. One that
  needs two lines moves into one line, and never jumps.
- New blocks slide out from behind the one they belong to, solid, never over
  each other, and get their names once they are clear.
- What the picture leaves fades early, so no cut-off words pass the edge.
- Nothing on the page shifts when a sentence or a button changes.
- HTML and SVG, moved with Motion. 3D is for the homepage only.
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
- There are seven: `clay`, `honey`, `leaf`, `sky`, `plum`, `rose` and `stone`,
  each strong and soft, in `shared/colours/`. Use only these, by name, never a
  value of your own. `rose` is only for what is refused or lost.
- **On the map** a topic has one colour, the same in the sidebar and around its
  film. Topics side by side differ.
- **In a film** colours have their own meaning, its vocabulary. Write it at the
  top of the film, such as `{ tasks: 'clay', projects: 'sky' }`, and use each
  colour for that thing only, from the first word to the last. Three or four
  are enough. The next film may start again.
- Words: 4.5:1 against what is behind them, or 3:1 when large.
- Buttons, sidebars, dialogs and menus are web-platform's. What is missing there
  is added there, never drawn here.

## Where it is

```
apps/docs/src/client/views/
├── shared/
│   ├── colours/        the seven colours, in both themes
│   ├── film/           pieces a film may use
│   └── big-picture/    what every big picture shares
│       ├── story/        the order things are said in, and what is in sight
│       ├── stage/        the blocks, and moving between them
│       └── player/       the voice, and the list of topics
└── package/
    ├── big-pictures.ts   which packages have one
    └── std-toolkit/big-picture/
        ├── topics/       one folder a topic, nested as the map is
        │   └── database/
        │       ├── index.ts        name, colour, sentences, topics under it
        │       ├── film.tsx        what happens inside
        │       ├── many-tables/
        │       └── one-table/      entities/, access-patterns/, versions/
        ├── end.ts        the last sentence
        └── voice/        one clip a sentence, and voice.json: made, never typed
```

To move a topic, move its folder. To remove one, delete its folder and its line
in the topic above.

### Add a topic

1. Make its folder under the topic it belongs to, with an `index.ts`, and add
   it there: to `topics` when it is a main one, to `deeper` when it is not.
2. Write its sentences: `inside`, and `back` and `open` when they are needed.
   Mark the words that move something, as in
   `'To answer a question, you [join] them again.'`. Where the mark needs
   another name, write `[many tables|kinds]`.
3. Make `film.tsx`. `reached('join')` is true from that word on. Something is
   in the picture from the first words, never an empty card.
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

1. Watch every move slowly, on a phone and on a desktop, in both themes.
2. Look at the moments in the middle of a move, not only its ends: that is
   where words leave their blocks.
3. Play it from start to end without touching it. Then jump about on the map
   while it plays.
4. Listen on a real iPhone: sound starts only after a tap.
5. Check it on a slow phone: it never drops below 60 frames a second.
