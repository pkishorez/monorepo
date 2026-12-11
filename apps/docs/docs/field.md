# The field

The cloud of particles behind the home page and three packages' first pages. A
page marks its stops with a shape; the cloud takes each shape as you scroll to
it. The code is in `src/client/views/field`.

## How a frame is made

1. `chapters.ts` finds the stops on the page. `scroll.ts` turns the scroll into
   one number: 2.5 is halfway from the third stop to the fourth.
2. `stage.ts` turns that number into two shapes, the one left and the one
   reached, and how far along the change is. `placement.ts` puts each in its
   half of the screen.
3. `painter.ts` hands both to the graphics card. The program in `shaders.ts`
   places every particle between the two.
4. `labels.ts` pins the shapes' words over them, with the same numbers.

Nothing is kept from one frame to the next, except the comet's trail. So
scrolling back is exact.

`field.tsx` runs the loop. It reads the layout only when the layout may have
changed, never in a frame.

## A shape

A shape is a file in `shapes`. It draws points into a Cloud, with the pen in
`shapes/shared/pen`. `shapes.ts` names every shape, how it is held on screen
and its words.

- A shape takes a share of the points. Dust takes the rest. It is drawn twice:
  once to count, then scaled to fill its share.
- The points are sorted by place. So a point of one shape is near the same
  point of the next, and a change flows across instead of scrambling.
- Lines are drawn at one density, so they all have the same weight. Random
  numbers are seeded, so a shape is the same every time.
- A diagram barely turns, so its words can be read. Its beats follow one chain:
  a Message flies, it lands, what it lands on pops with a ring, and the next
  thing starts as that settles. Each loop closes where it began.
- Only what moves or reacts is vermilion. The rest is grey, so the eye goes
  where things happen. The color is in `shaders.ts` as `ACCENT` and in
  `styles.css` as `--field-accent`. Change both.

### Motions

Each point has a Motion: a `Kind`, a phase from 0 to 1, and three numbers. The
shader reads the same numbers. Some kinds keep time by the story clock, a loop
of 9 seconds (`STORY`) counted from 0 to 1.

| Kind      | What the point does                         | Phase                               | The three numbers                             |
| --------- | ------------------------------------------- | ----------------------------------- | --------------------------------------------- |
| `flow`    | travels away from its place, over and over  | when                                | x, y, z of the way                            |
| `orbit`   | turns round the shape's z axis              | unused                              | radians per second                            |
| `twinkle` | glints                                      | when                                | speed                                         |
| `cycle`   | lights in its turn                          | 0 glows, 0.5 flashes once, 0.9 dims | start, length (both 0 to 1), seconds per loop |
| `reveal`  | is drawn along a path, then dissolves       | how faint it is before              | place on the path, start, length              |
| `message` | a bright head with a tail runs along a path | when                                | place on the path, laps per second, width     |
| `arrive`  | flares as a Message lands on it             | when                                | where it lands, laps per second, glow in laps |
| `travel`  | waits, then flies in an arc                 | when; build it with `moving`        | x, y, and length with the move packed in      |
| `glide`   | the same, in a straight line                | when; build it with `moving`        | the same                                      |
| `gather`  | gathers from all round, then scatters       | when                                | length, how far                               |
| `pop`     | swells and brightens                        | when; build it with `popping`       | centre x, y, and repeats with the size        |
| `ripple`  | runs out from a centre as a ring            | when; build it with `rippling`      | centre x, y, and repeats with the reach       |
| `stream`  | light runs along a line                     | when                                | place on the line, how long, repeats          |

Two numbers are packed into one where they run out of room. The phase is the
fraction of the kind.

**The same sums are written twice**: in `pen/clock.ts` for the words and in
`shaders.ts` for the points. If only one changes, a word no longer names the
thing that is lit. The easings, `loopOf`, and what `travelled` and `gathered`
work out must match. The timings do: both read `TIMING`.

## What the code cannot say

### It must never stop the page

- **Without WebGL2 nothing is drawn**, and the page reads the same. Shaders that
  fail to build turn the field off.
- **Shapes are made in a Worker**, so the page never stalls. If the Worker
  fails or goes quiet, the rest are made on the page, one for each task.
- **Only the shapes found when the page opens are made.** One that turns up
  later is drawn as the first.
- **Slow frames make it less sharp.** The first second is not counted, because
  the shapes are still being made.
- **Each visit has its own canvas, and gives its graphics context back.** A
  browser allows only a few.
- **A lost context comes back empty**, so every shape is sent again.

### Finding what is wrong

Add `?debug` to the URL, or set `localStorage.debug = 'field'`. The console
then says each step, with the time since the start. Every two seconds it says
how many frames were drawn and how many pixels are lit. It reads them before
the browser takes the frame, so you can tell which one failed: the loop, the
drawing, or the browser. A timer outside the loop says when frames stop.

### Color

- **A pixel's alpha always covers its color.** In the dark, light adds up, and
  it is tempting to leave the alpha at 0. Chrome often shows that as a glow.
  Other browsers, and Chrome on some graphics cards, show nothing. In the debug
  trace, "bare" pixels have this fault; there should be none.
- **Ink cannot glow on paper.** In the light theme a pop swells more and
  darkens less, points are a little larger and softer, and faint ones are
  lifted.
- **A point below one pixel flickers.** It is kept at one pixel, and fainter.
- **The soft light behind a shape fades in many uneven steps**, so it has no
  edge. Grain over it would hide the rings such a fade can show;
  `--field-grain` is 0 now, so the light theme is plain white.

### Scrolling

- **`smooth.ts` makes the mouse wheel glide.** A wheel moves the page in steps.
  The words would jump while the shapes ease behind. Touch and trackpads are
  left alone, as they are smooth already. So are boxes that scroll by
  themselves, and readers who ask for less motion.
- **A shape is whole only for a moment, while its words are being read.** The
  rest of the way it moves with the scroll, so the two never come apart. Each
  particle starts a little before or after its neighbours, so a shape builds
  across and is never a fog.
- **The first stop's middle can be above the line being read** when the page
  opens, as on a phone. Then the way to the next stop starts at the first
  scroll.
- **With less motion asked for**, nothing drifts, turns or pops. Every loop is
  held at 0.7, a moment where each story is told. A frame is drawn only when
  something changed.

### On a phone

- The shape holds the top of the screen, a little over half. The words scroll
  up from below and pass into a curtain there. `room` in `placement.ts` and
  `curtain` and `backdrop` in `card.ts` name the same height. Change them
  together.
- The curtain comes in only as the story starts, and leaves after the cloud
  does, once the words it hid are gone.
- The toolbar sliding away changes only the height. The field ignores it.
- Only names and Messages are shown, five at most unless a shape says
  otherwise. A word that would cover a more important one waits.
- There is no comet. It would cross the shape.

### The comet

- Where it is depends only on the scroll and the clock. Its trail is the path
  it drew, smoothed, so a fast scroll bends and has no corners.
- The trail fades by length and by age. A long run after a fast scroll is gone
  quickly, and a slow circle round a shape keeps its tail.
- Its arrays are kept between frames, so the loop leaves no garbage.

### Words over the field

- They are spans moved by a transform in the same frame, with no render by
  React. Screen readers skip them, because the page's own words say the same.
- They are measured again when fonts load or the width changes. Doing it on
  each change of height would lay out the page for each word.
