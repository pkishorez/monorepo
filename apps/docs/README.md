# docs

The kestack website, being rebuilt from nothing: pictures first, as few words as possible.

## Big picture

A Kabuki Start app on `@kestack/web-platform`, drawn at the build as static
pages: the [package pages](#how-a-package-is-explained), and `/`, which tells one
story as you scroll: in
a snowy clearing, the parts of kestack stack up into a factory, and a city spreads
out from it to the horizon.
The story is in `src/client/views/factory/films/rise.ts`, the city in
`films/city/`, and the words under it in `scenes.ts`. The houses with an orange
roof and a name are the apps in this repo: `town.ts` lists them. Once the city
stands, the camera turns around the factory by itself, in `films/tour.ts`.

The city looks endless but is not: `films/city/plan.ts` lays the same block of
street out again and again up to `REACH`, and the haze in `shared/light.ts`
hides where it stops. Each kind of thing is one `crowd`, drawn at once. Cars all
drive at one speed, and those going one way cross each junction halfway between
those going the other, so they never meet.

Each part grows out of the one below it, from Effect at the bottom to the roof.
The big words flow into each other: the word glides as one while a wave runs
through it, and each letter softens and becomes the next without ever stopping.
`flowing` in `shared/title.ts` moves them, and `shared/liquid.ts` shapes them.

The look is a white winter model: matte like foam board, with snow falling. The
factory is one warm family: sand is what others made;
orange, apricot and white are what we made; brown is its words and windows.
The city wears softer shades of the same warmth, with sage green (`TOWN` in
`shared/palette.ts`), so the factory stays the strongest colour. After dark only the light changes, never a colour: the factory
keeps its paint, and `AT_NIGHT` in `shared/palette.ts` holds the darker shade of
everything around it.

One number says how dark it is, from 0 to 1: `night`, eased by `darken` in
`reel.ts`. Everything follows it: the light (`shared/light.ts`), the sun and moon
(`films/sky.ts`), the lamps, and the page's own colours, which `.dusk` in
`styles.css` mixes from `--night`. Nothing has a fade of its own, web-platform's
included (`fades: false`). Halfway, `SafariBars` in `factory.view.tsx` makes iOS
Safari recolour its bars.

`films/snow.ts` gives each flake a place around the factory, so as the camera
turns, near flakes pass one way and far ones the other, like everything else in
the scene. Only time makes them fall. Distances are shares of how far the camera
stands, so the snow looks the same close up and over the city. Most flakes are
tiny and a few are bigger, and each sways and flutters at its own pace.

A click anywhere sends a ripple through the whole picture, as if it lay under
water. `ripples.ts` copies the finished picture and draws it again, bent and
lit along the rings, and does nothing while no ripple moves. The further a click
is from the far corner, the bigger its ripple, so the theme button in the corner
sends one across the whole page.

Names on the blocks are lowercase, like kestack; only the big title on top starts
with a capital.

The letters that stand in the picture are `shared/google-sans.json`: outlines of
Google Sans Flex (weight 800, `ROND` 100) for only the letters used. A title with a new letter needs that file
made again.

The page opens on plain text, which is in the built HTML, so it shows before any
script runs. web-platform's `Spinner` holds the place of "Scroll to build it" until
the film is ready. Then the woods grow up behind the text (`arrival`, 0 to 1, in
`reel.ts`).

The film opens in a clearing in the snow, in `films/clearing/`: the woods and
hills, a small workshop with a smoking chimney, a snowman, and a plot marked out
with the blocks waiting on it. As you scroll, the text fades, the plot clears, Effect grows
there and its name rises out of it. The clearing stays while the factory is built,
and goes when the city grows. `plan.ts` there says when each thing comes and goes,
and `landing.ts` lets some flakes settle on the ground.

Once the city stands, spring comes: the snow melts outward from the factory, lawns
and trees and roofs take their colours from `SPRING` in `shared/palette.ts`, the
flakes become petals, and balloons rise (`films/city/balloons.ts`). `bloom` in
`films/city/plan.ts` says when it reaches each thing.

The camera turns one way only, counter-clockwise: `turnAt` in `shared/stage.ts`
says how far at each moment, and `films/tour.ts` goes on from there. The sun, the
moon and the clouds (`films/sky.ts`) are placed by `hang`: at a spot in the
picture, far behind everything, not on the stage. So they are in every scene, the
city's too, and keep their size as the camera moves. A full turn carries each
cloud once across the sky. A name tag fades while the factory hides its house.

The film is a pure function of time, drawn with `@kestack/film-toolkit`, and
the scroll position is the time.

Two things keep the city quick:

- `films/city/spread.ts` splits each crowd in two. Only what is near throws a
  soft shade; what is far, in the haze, does not.
- Each name tag has a plain `<div>` between the `<li>` that moves and its link.
  A link takes `text-decoration` from its parent, so without the `<div>` the
  browser restyles it on every frame, and each frame takes longer than the last.

`shared/frame.ts` sets how far away the camera stands for the size of the window:
the whole building always fits, and past a certain size a bigger window shows more
of the snow around it, not a bigger building.

The PWA is off while the page changes often. It must come back before this
ships: visitors of the old site still have its Service Worker.

## Getting around

`shared/packages/` lists the packages the site knows, in groups. The icon at the
top left opens the sidebar. On the homepage it is a drawer with that list
(`factory/package-drawer.tsx`). On a package's pages it stays beside the page on a
wide window, and shows that package's own lessons; the button at its top switches
to another package (`package/package-menu.tsx`). Both are one `MenuPanel` from
`shared/menu/`.

On a phone a swipe right opens it too. Safari tells a page nothing of a finger
that lands while the phone itself glides the page, so on the homepage Lenis moves
the page under a finger and glides it (`smoothScroll` in `factory/use-reel.ts`),
and a swipe is heard at any moment.

## How a package is explained

A package has one page, in three parts: **Big picture** says what it is,
**Workflow** how you use it, and **Internals** how it works. Each part is a series
of lessons, and `package/parts.ts` says which lessons each package has. A part
with none is listed as to do. Only the big picture of `std-toolkit` is made; it is
the model for the others.

A series builds one small thing, a step at a time: here, a to-do list. A lesson
is one question about it, such as `/std-toolkit/a-wrong-change`, with the question
as its title. It opens with the answer in a sentence or two, and then does it in
about four numbered steps.

**Watch** tells the lesson in a video of under a minute, with play, a time slider,
sound, and a button for each step that goes there. **Read** is the same words as a
short post, with a silent, moving picture beside each step, one moving at a time.
What is picked stays picked from lesson to lesson.

The video starts by itself when someone comes from another page, and waits for
Play when the browser or reduced motion asks for it. It never goes on to the next
lesson alone.

- `views/shared/story/` tells any lesson: `<Story lesson={…}>`, `<WatchOrRead>` to
  pick how, and `<FilmStill>` for its picture, all inside one `<StoryRoom>`.
  `playback.ts` keeps the pictures on the time of the voice, and `clips.ts` plays
  the silent ones. `phrases.ts` breaks what is said into what fits on the screen.
  `telling.ts` gives every scene its time. `plan.ts` works out how each box gets
  from one scene to the next, and `draw.ts` puts them on the page, as plain HTML.
- `StoryRoom` holds the one `<audio>` every lesson plays in. An iPhone lets an
  element play by itself only after a tap has started it once.
- `big-picture/lessons/` has a folder for each lesson: its question and pictures,
  its `voice.m4a`, and `script.json`, whose lines are the paragraphs of the post,
  with a time for every word. A line with a `step` starts that step. `*Stars*` mark
  the words that matter. A `beat` says on which word a picture is shown:
  `on: 'part.sqlite:2'` is the second "SQLite" of the line `part`, and `-0.1` after
  it is a little sooner. Every line has at least one, for its picture in the post.
  What is shown is drawn once, on a sheet 340 wide around its centre, and made to
  fit a phone and a wide window.
- A box's part is named after what it sits on, `task.name` on `task`, and goes
  where it goes. A box in two scenes glides from one to the other; `from` grows it
  out of another box, and `into` sends it into one.
- To leave a lesson out, delete its folder and its line in `big-picture/index.ts`.
  To leave a package out, delete its line in `shared/packages/packages.ts` and, if
  it has lessons, its folder and its line in `parts.ts`.

The rules every page keeps:

- **One idea at a time.** Each lesson goes on with what the last one made, and
  opens by answering its question in a full sentence.
- **What is said is what moves, on the word that says it.** Nothing moves for show.
- **A thing keeps its shape.** What becomes something else glides into it, so the
  eye never has to look for it again. It eases in and out, and never bounces.
- **A colour means one thing.** Green is new or safe, yellow a way to find
  things, red refused, and grey asleep.
- **Everything said is true.** It was checked against the package first.

The voice is made outside this repo. A line that changes needs a new recording
in its lesson's `voice.m4a` and new times in its `script.json`.

## Usage

```bash
pnpm --filter docs dev     # dev server
pnpm --filter docs build   # static pages, in apps/docs/dist
pnpm --filter docs lint
```

How it is deployed is in [docs/ci.md](../../docs/ci.md#staging-and-production).

## Fast on a phone

Script time is what a slow phone runs out of first, so nothing is worked out twice:

- A `crowd` stops counting outside `during`, the part of the story in which it
  grows, and colours only what is still changing.
- The picture of the shade and the pictures of the sky's light take turns, one
  each frame.
- Shapes have only the triangles that can be seen: `fine` in `slab`, and `CELL` in
  `shared/liquid.ts` for letters. Triangles cost more here than pixels.
- `pace` in `reel.ts` lowers the sharpness when frames come later than the screen
  could show them.
