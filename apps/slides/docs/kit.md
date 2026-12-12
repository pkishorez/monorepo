# Why the kit moves as it does

The kit in `decks/kit/` is what every Deck is built from. How to use it is
in [decks/tool/SKILL.md](../decks/tool/SKILL.md). This page holds the
reasons behind its numbers and choices.

## Motion

- **Curves.** Anything arriving or leaving uses a strong ease-out. Something
  already on screen that moves to a new place uses an ease-in-out. Nothing
  enters on an ease-in.
  - `ease.out` (ease-out-quint): reveals, enters and exits.
  - `ease.expo` (ease-out-expo): a slide arriving. Its fast start reads as
    an instant answer to the key press.
  - `ease.inOut` (ease-in-out-quart): something on screen moving.
  - `ease.drawer`: the iOS drawer curve.
- **Durations.** Exits run about 30% faster than enters. Reveals stay short,
  so a presenter's press feels answered at once. Only a slide's own arrival
  and the World's flights are long. Every value is in `timing`: a reveal
  arrives in 0.36s and goes in 0.24s, a slide arrives in 0.55s and leaves in
  0.36s, staggered items are 0.045s apart, and a particle morph takes 1.6s.
- **Transitions.** Each transition's arrive and leave keep their own
  timing, so leaving stays faster than arriving.
- **Words follow the camera.** In a Deck with a World, the camera leads and
  the words follow a beat later, as if flown past.
- **Morph without stretching.** `keepShape` glides to the new place without
  reshaping to the new box, for text whose two boxes differ in shape.

## The World

- **Shots add up.** A slide's shot is merged over every shot before it, so a
  slide names only what changes. The World flies to each shot rather than
  cutting.
- **The camera is a critically damped spring** (Unity's SmoothDamp). It
  starts soft, lands on a long ease-out, and keeps its velocity when the
  target changes mid-flight, so a presenter pressing fast never sees a
  jump. `flight` is roughly how long it takes to get most of the way; most
  of a flight lands in about twice that.
- **Frame time is capped**, so a hidden tab that comes back does not leap.
- **The story position** is the Deck's place as one smooth number: the slide
  index plus how far through its steps.
- **A still shot keeps breathing.** The camera leans a little toward the
  pointer.
- **The pointer drifts on its own.** The shared Stage ignores the mouse, so
  with no pointer, or none for a few seconds, the light wanders a slow idle
  path. Under reduced motion that path holds still. A live pointer gets the
  requested smoothing; the idle path is slow already.
- **The pointer meets the focus plane.** Its ray is stretched to land on the
  plane the camera looks at, not on a sphere around the camera.
- **Bloom is rebuilt** only for a new renderer, scene or camera. Its size and
  settings are set on every change instead.

## Particles

- A form may be async: text waits for its font. The player adds the Google
  Fonts stylesheets as the Deck mounts, so text forms wait for them first.
  A missing font falls back to the system one, and the shape still reads.
- A seeded random makes a form look the same on the Stage and in its
  Library still.
- Italic overhang reaches past a word's measured width, so text forms leave
  room on either side.
- A bar chart picks each column in proportion to its height, so tall bars
  are as dense as short ones.
- A morph starts each particle from where it is right now, so a morph cut
  short carries on smoothly. The other forms are built in the background,
  so the next morph starts on the key press.
- When the spin stops, the cloud settles back to face the camera, the short
  way round, so text forms read.
- A galaxy is keyed by its colour values, so an inline array does not
  rebuild it on every render.

## Fonts

- A family in a Deck's `fonts` is a plain name (`Fraunces`) or a whole
  Google Fonts spec (`Fraunces:opsz,wght@9..144,100..900`). A plain name
  tries the widest variable range first and falls back, since Google
  refuses a range a family lacks.
- The kit asks for `ital,wght@0,300..900;1,300..900`. Google refuses it
  (400) for a family without italics or that range, such as Space Grotesk
  and JetBrains Mono. The Actors sample loads its own fonts once instead.
- Fraunces asked for that way arrives without its optical-size axis and
  looks heavy at display sizes. The Kinetic sample loads it with every axis.

## Lessons from the samples

- Gradient-clipped text cannot hold transformed children. The Chrome
  sample's headline enters as one piece.
- Persistent chrome, such as the Abyss sample's depth gauge, lives in the
  World, not a slide, so it glides instead of redrawing.
- Inside the app, the Stage decides where to go. A Deck opened on its own
  steps itself.
