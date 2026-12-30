# @kestack/film-toolkit

Short 3D films written as code: blocks, moves, a camera and a voice, played live, scrubbed, and saved as a video.

## Big picture

An explainer video is hard to write as code when every movement needs its
seconds worked out by hand. Here a film reads like a script: put blocks on a
stage, say what they do in order, and say what the voice says. The seconds
follow from that.

Every film plays in two themes, light and dark: the same blocks under the same
soft lamp, in a white room or a dark one. A colour is a name, such as `blue`,
and each theme has its own Tailwind shade of it. A film written with
`sideBySide` shows both themes at once. Movement, camera and three.js
objects of your own fit in anywhere.

The code has one folder for each thing a film is made of:

- `blocks/`: one file for each block. `block.ts` says what a block must give.
- `moves/`: one file for each move, and `physics.ts`, which they share.
- `camera/`: every camera move.
- `theme/`: the colours, and how each theme is lit.
- `time/`: what starts when, and how long it lasts.
- `film/`: runs a film's code once and writes its Score.
- `play/`: draws a Score in 3D, plays it with sound, and saves it.

It is an experiment, and not published. How a film is timed, and what plays
in which browser, is in [docs/story.md](docs/story.md). What was tried, liked
and disliked is in [LEARNINGS.md](LEARNINGS.md). Agents write films with the
[create-video](skills/create-video/SKILL.md) skill.

## Install

It is private to this repo: add `"@kestack/film-toolkit": "workspace:*"`.

## Exports

### `@kestack/film-toolkit`

| Export         | What it does                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `film`         | Names a film and the code that writes it.                                                                        |
| `writeScore`   | Runs that code once and gives back every move with its seconds.                                                  |
| `leftOf`       | A place to the left of a block.                                                                                  |
| `rightOf`      | A place to the right of a block.                                                                                 |
| `onTopOf`      | The place on top of a block.                                                                                     |
| `box`          | A box with crisp edges, and a word on its front.                                                                 |
| `disc`         | A round slab, such as a plate.                                                                                   |
| `ball`         | A ball.                                                                                                          |
| `page`         | Real HTML and CSS on a standing panel; live in Chrome only.                                                      |
| `code`         | Code on a standing panel, which changes from one text to the next.                                               |
| `custom`       | Any three.js object, painted with the film's own light.                                                          |
| `slab`         | The shape a box has, to build a `custom` block from.                                                             |
| `word`         | A printed word, to put on a `custom` block.                                                                      |
| `loadFonts`    | Loads the letters. Wait for it before `makeStage`.                                                               |
| `between`      | A theme part of the way between two others, such as day and night.                                               |
| `lightTheme`   | White room, light shades.                                                                                        |
| `darkTheme`    | Nearly black room, with white things in matte silver.                                                            |
| `makeStage`    | Builds a Score on a canvas and draws any second of it. `live` draws lighter, for a page that never stops moving. |
| `makePlayer`   | Plays, pauses and seeks a film with its sound.                                                                   |
| `saveVideo`    | Draws every frame and gives back an mp4.                                                                         |
| `missingNeeds` | What this browser lacks to play a Score live.                                                                    |

## Usage

### One message, told in order

```ts
import { ball, box, film, leftOf, onTopOf } from '@kestack/film-toolkit';

export default film('One message', ({ add, say, camera }) => {
  const server = add('server', box({ label: 'Server' }), [4, 0]);
  const message = add('message', ball({ colour: 'red' }), [-4, 0]);
  camera.open(message, server);

  message.drop();
  say('One small message travels to the server.');
  message.travelTo(leftOf(server));
  say('And lands on it.');
  message.leapTo(onTopOf(server));
});
```

- `add` only puts a block somewhere. Verbs carry the time.
- Verbs follow each other; `at` pins one to another move.
- What is landed on gives a little, and carries what stands on it. A block
  with a `sound` is heard each time it lands.

### Move on a word

```ts
say('The answer is on a server, far away.', (on) => {
  server.drop({ lands: on('server') });
  lamp.glow(1, { at: on('far') });
});
```

- `on` gives the second a word is said: `on('server', 2)` is the second time.
- What is inside happens while the line is said, and the next line does not
  wait for it. Without a function, the next line waits for every move.
- `at` is when a move starts, and `lands` is when a fall touches down.
- The voice's word times come from `words` in the recordings. Without them they
  are guessed from the letters.

### Choose where the camera stands

`camera.stand({ turn: -1, tilt: 22 })`, before `camera.open`, sets the angle a
whole film is seen from. `camera.show(blocks, { tilt: 34 })` goes higher on its
way to them. Straight and high suits a diagram: what is further back is seen
above what is in front, so code can stand behind the scene and hide nothing.

`camera.stand({ x: 0, y: 0, z: 0, wide: 10 })` puts it at a place, and there it
stays.

### Fly the camera through a scene

`camera.fly(...stops)` is one smooth flight without a cut. Each stop says when,
and only what changes: `{ at: 4, x: 2, wide: 9, lens: 30 }`. It never goes past a
stop. Give a place where the camera rests two stops, a little apart, so it still
drifts. A bigger `lens` makes far things smaller and the room deeper.

A theme may also have a sky, `zenith`, a `sun`, and `water` from 0 to 1.

### Build a small world

```ts
export default film('A town', write, {
  theme: (base) => ({ ...base, back: '#f6e3cf', haze: 0.02 }),
  daylight: (t, day) => between(day, night, (t - 40) / 6),
});
```

- `haze` lets far things fade into the sky, all but a paint with `hazed: false`,
  such as a cloud, and `lamp: { turn, up }` says where
  the light comes from.
- `daylight` changes the theme while the film plays.
- A stop of `camera.fly` may have `blur`, how wide the lens is open, and
  `focus`, how far behind the middle of the picture it is sharp. Save such a
  film with 16 `samples` or more, or blurred edges look doubled.
- The paint of a `custom` block takes a hex colour, and `glow: (t) => number`,
  so a window can light up at a second.
- Build everything on one scale and let the camera go near. Shadows stay as
  fine for a cup as for a town.

### Hang it on a wall

`film(title, write, { onWall: true })` puts the floor upright behind the blocks
and looks at it straight from the front. Good for a diagram: it looks flat, and
soft shadows give it depth.

- The film option `theme: base => ({ ...base, ground: ... })` changes the wall
  for this film alone. It runs again when the viewer changes theme.
- A place is `[x, y, z]`, with `z` how far a block hangs from the wall.
- `appear` and `vanish` bring a block and take it away without a fall. A
  `custom` block with `fades: true`, such as words, fades instead of growing.
- `rise` brings a block up out of the floor, and `sink` takes it back.
- `say(text, during, voice)` speaks a line with another voice, for a
  conversation.
- `code({ bare: true })` writes code in the air, without a panel behind it.
- `travelTo(spot, { linger: 0.15, lean: false })` is one smooth glide: it slows
  half way, long enough to read, and nothing leans or rocks.
- `travelTo(place, { arc: 1.7 })` goes there through the air.

### Film it upright

`film(title, write, { shape: 'tall' })` makes a 9 by 16 picture, for a phone.
The app, `score.ratio` and a saved video follow it. `wide`, 16 by 9, is the
normal shape.

### Show code

```ts
import { code, film } from '@kestack/film-toolkit';

export default film('Names', ({ add, camera }) => {
  const text = add(
    'code',
    code({ lines: 3, columns: 24, colours: { User: 'blue' } }),
  );
  camera.open(text);

  text.drop();
  text.write('const one = new User()');
  text.write('const one = new User()\nsave(one)');
  text.mark('save(one)');
  text.mark();
});
```

- `write` changes the code. A line that mostly stays glides to its new place,
  and new ones fade in, one by one.
- Words are coloured as in an editor, by [Shiki](https://shiki.style), in both
  themes. The shades are the `code…` colours in `src/theme/colours.ts`.
- `mark` puts a band behind one part, or several, and dims the rest. Without a
  part, everything is clear again. The `dim` option sets the opacity of the
  surrounding code, from 0 to 1. It defaults to 0.32.
- `title` prints a file's name above the code.
- `colours` gives a word the colour of the block it stands for.
- A block may have moves of its own, as `code` has. A `custom` block gives them
  as `moves`, and `add` hands them back beside `drop` and the rest.

### Play it on a canvas

```ts
import {
  lightTheme,
  loadFonts,
  makePlayer,
  makeStage,
  writeScore,
} from '@kestack/film-toolkit';

await loadFonts();
const score = writeScore(film);
const stage = makeStage(score, {
  canvas,
  width: 1600,
  height: 900,
  theme: lightTheme,
});
const player = makePlayer(score, stage, ({ t, playing }) => {});
player.show();
```

Every building block, live and with its code, is in
[apps/films](../../../apps/films/README.md).
