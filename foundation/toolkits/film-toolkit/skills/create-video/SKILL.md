---
name: create-video
description: Make a short 3D explainer film with @kestack/film-toolkit, from the story to the saved mp4 in light and dark. Use when asked for a video, an animation, an explainer, a product film or an animated slide in this monorepo, when changing a film in apps/films/films, or when a film feels rushed, unclear, flat or not premium.
---

# Create a video

A film is one TypeScript file. It reads like a script: blocks stand on a
stage, then things happen one after another. You write what happens; the
seconds follow from that.

Read [LEARNINGS.md](../../LEARNINGS.md) first. It holds what was already
tried and disliked. How films are timed is in
[docs/story.md](../../docs/story.md), and every export is in the
[README](../../README.md).

**Teaching something?** It is a story, not a list of facts. Follow "Lessons
are stories" in [LEARNINGS.md](../../LEARNINGS.md), and read
`apps/films/films/demos/what-is-an-effect.ts` before you write. Its people,
house, letter, signs and dotted way are in `films/things/story.ts`: use them
again, so a series plays in one world. If it is about how parts talk to each
other, read `what-is-rpc-toolkit.ts` instead: a flat, upright picture with
the code always in view. Its tiles and plates are in `films/things/flat.ts`.

Before any code, answer these in one line each, and show them to the user:

1. Who wants what?
2. What goes wrong, twice, and which part of the idea is each?
3. Which question turns the story?
4. Where does the idea happen, as a place and not as a box?
5. What is the first picture, and how has it changed at the end?

A film that teaches starts from `talk` in `apps/films/films/things/stage.ts`:
one voice asks, another answers, on an empty stage. Read "A conversation on a
stage" in LEARNINGS.md first, and copy the shape of `what-is-an-effect.ts`.

## 1. Write the story in words

Before any code, write three to six short sentences: what the voice says.

- One idea in each sentence, in words a person would say.
- Under each sentence, write the **one** thing that moves while it is said.
- If two things must move, ask whether they are one event. If not, make two
  sentences.
- Cut every sentence that nothing on the stage can show.

## 2. Set the stage

- One to five blocks, all in greys: `clay`, `sheet`, `ink`. Then one accent,
  for the one thing the voice talks about now. It moves on with the voice. If
  everything is highlighted, nothing is.
- The subject is about 40% of the picture's height. Time runs left to right.
- Blocks that belong together stand half a block apart; blocks that talk to
  each other stand one and a half apart.
- Start with `camera.open(...)` on everything the first sentence needs.

## 3. Write the film

Films live in `apps/films/films/`. One that teaches or tells something is
`demos/<name>.ts`, under `DEMOS` in `films/index.ts`.

```ts
import { ball, box, film, leftOf, onTopOf } from '@kestack/film-toolkit';

export default film('Saved', ({ add, say, camera }) => {
  const disk = add('disk', box({ size: [3, 1.2, 2.4] }), [3, 0]);
  const file = add('file', ball({ colour: 'blue' }), [-3, 0]);
  camera.open(file, disk);

  file.drop();
  say('Your file goes to the disk.');
  file.travelTo(leftOf(disk, 1));
  say('And there it stays.');
  file.leapTo(onTopOf(disk));
});
```

- Let moves follow each other. Reach for `at` only to answer something: a
  landing (`hop.lands`) or an end (`trip.end`).
- In a lesson, put moves on words: `say('…', (on) => { … })`, with
  `lands: on('server')` for a fall and `at: on('asks')` for the rest. The voice
  never waits; add `rest` where the picture needs quiet.
- Never move a support by hand for a landing, or place a landing's sound. Say
  `onTopOf(disk)`, and give the block a `sound`.
- Name each part with `chapter('…')` when a viewer may want to jump to it.
- Leave `lasts` out. The normal times were chosen to be read. If a move
  feels wrong, look at the story first, then at the time.
- Parts that talk to each other hang on a wall: `film(…, { onWall: true })`,
  with `appear` and `vanish` instead of `drop` and `leave`. Words fade
  (`fades: true`), and messages glide with `linger` and `lean: false`.
- For a phone, add `shape: 'tall'`. The camera then stands still:
  `camera.stand({ x: 0, y: 0, z: 0, wide: 10.4 })`.
- For a film that sells: say the problem, then the answer, in plain words and
  without a metaphor. Give it one place, everything at its true size, and one
  long camera move. See "Build a small world" in the README.
- Move the camera only when the picture cannot hold what comes next.
- Verbs: `drop`, `leave`, `travelTo`, `leapTo`, `press`, `turnTo`, `glow`.
  Camera: `stand`, `open`, `focus`, `show`, `closer`, `around`, `above`, `follow`.
- Anything else is free: `custom` takes any three.js object, `page` any HTML,
  and `pose((t) => …)` any movement that is a function of the second `t`.
- `code` shows code, coloured as in an editor: `write` changes it, and `mark`
  points at a part, or at several. Explain an API with it, one change at a time.
- A `custom` block says how it lands: `soft`, `bounce` and `sound`.
- In a `custom` block, round edges with `slab` and print words with `word`.

## 4. Look before you listen

Run these in `apps/films`.

```sh
pnpm render <name> --sheet 12            # 12 moments, light and dark
pnpm render <name> --theme dark --at 7.5 # one large picture
```

Open the pictures and ask:

- With the sound off, can you say what happened between any two moments?
- Is the thing that matters the only strong colour, and never cut off?
- Does every block have a shadow that holds it to the floor?
- Do light and dark tell the same story, with nothing lost in either?

## 5. Voice, then video

```sh
pnpm generate:voice   # speaks each new line; a changed line is spoken again
pnpm render <name>    # public/films/<name>-light.mp4 and -dark.mp4
pnpm render <name> --short 1080  # a larger picture, such as for a phone
```

Watch it once at normal speed in the app. Start `films` in DevTools, as the
`workbench` skill says.

## When it is not good yet

| It feels      | Usually because                       | Do                                              |
| ------------- | ------------------------------------- | ----------------------------------------------- |
| Rushed        | Two things move at once, or no rest   | One at a time; `rest(0.5)` after what matters   |
| Unclear       | The camera moves while the block does | Move the camera first, or `follow` the block    |
| Slow          | A sentence with nothing to see        | Cut the sentence, not the move                  |
| Cartoony      | Extra bounce or squash was added      | Take it out; a landing gives enough by itself   |
| Flat or cheap | Seen from the front, with a floor     | Keep the camera's own turn, or hang it `onWall` |
| Too much      | More than five blocks, or two colours | Remove until it breaks, then put one back       |

## Before you finish

- `pnpm lint` and `pnpm test` pass in `apps/films`.
- Anything the user liked or disliked is a new line in
  [LEARNINGS.md](../../LEARNINGS.md), in their words.
