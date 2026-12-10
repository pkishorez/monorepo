---
name: slides-deck
description: Write, preview and build a Slides Deck — a folder of TSX slides that the Slides app plays with Motion animations, step reveals, morphs between slides and three.js scenes. Use when asked to make a presentation, a deck or slides in this folder, or to change one.
---

# Writing a Slides Deck

This folder holds Decks. A Deck is TypeScript and React: anything you can draw in a browser you can put on a slide.

The Slides app plays only **built** Decks: it never compiles one. You write the Deck, check it in a browser, then build it. The `./deck` command in this folder does all three:

```sh
./deck new "My talk"     # copies the starter into my-talk/
./deck dev my-talk       # hot-reloading preview: http://127.0.0.1:4711/deck/my-talk/
./deck build my-talk     # writes my-talk/dist/, which the app plays
./deck list              # every Deck, and whether its build is current
```

A Deck is done only when `./deck build` passes. Until then the app shows it as "Not built yet"; after an edit, the app keeps playing the last build until you build again. Never edit `dist/`.

## A Deck's shape

```
my-talk/
├── deck.ts          the Deck: title, theme, the slides in order
└── slides/
    ├── 01-cover.tsx one slide per file, default-exported
    └── 02-idea.tsx
```

```ts
// deck.ts
import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import idea from './slides/02-idea.tsx';

export default defineDeck({
  title: 'My talk', // shown in the Library; keep it a plain string literal
  description: 'One line on what it is', // shown in the Library; a plain string literal
  theme: {
    background: '#07070a',
    foreground: '#f4f4f5',
    accent: '#7dd3fc',
    accent2: '#f0abfc',
  },
  fonts: ['Instrument Serif'], // Google Fonts: a name, or a full spec like 'Fraunces:opsz,wght@9..144,100..900'
  transition: 'fade', // the default between slides
  slides: [cover, idea],
});
```

```tsx
// slides/02-idea.tsx
import { Frame, Morph, Reveal, Title, slide } from '@slides/kit';

export default slide({
  title: 'One idea', // shown in the presenter's Control window
  notes: 'What to say here.', // speaker notes, private to the presenter
  steps: 2, // how many presses this slide takes before moving on
  transition: 'zoom', // how this slide arrives: fade | slide | rise | zoom | blur | flip | flow | none
  render: ({ step }) => (
    <Frame>
      <Morph id="headline">
        <Title size={84}>One idea per slide</Title>
      </Morph>
      <Reveal at={1}>First point</Reveal>
      <Reveal at={2}>Second point</Reveal>
    </Frame>
  ),
});
```

Import only from `@slides/kit`, `react`, `motion/react`, `three` and `@react-three/fiber`. There is no `node_modules` in this folder; the toolchain behind `./deck` gives those. Tailwind classes work too. Put images and other files in the Deck folder and import them (`import photo from './photo.jpg'`), so the build carries them.

## The canvas

Every slide is drawn on a fixed **1920 × 1080** canvas and scaled to fit, so write sizes in pixels for that canvas: body text 40–56px, titles 84–180px, padding around 120px. Never size for the window. The canvas clips: keep everything inside it.

## Motion: the three kinds

1. **Steps** (`steps: n` and `Reveal at={k}`): each press of → reveals the next step; after the last step it moves to the next slide. ← walks back. `step` is also passed to `render` and readable with `useStep()`, so anything can depend on it.
2. **Morph** (`<Morph id="x">` on two neighbouring slides): the element with the same id glides and reshapes from one slide to the next, like Keynote's Magic Move. Use it for the thread that carries the talk: a title shrinking into a header, a box growing into a diagram, a logo moving to a corner. Morph scales the box, so text whose two boxes differ in shape gets squashed: give it `keepShape` to glide without reshaping, or keep both boxes in proportion.
3. **Loops** (`Float`, `Pulse`, `Spin`, `Drift`, `Marquee`, backgrounds, 3D): idle motion while a slide is on screen. Keep loops slow and quiet behind text.

## Timing

A presenter presses often, so every press must feel answered at once. The kit's values (`timing` and `ease` from `@slides/kit`) follow these rules; match them in your own `motion` code:

- **Ease-out for anything arriving or leaving** (`ease.out`, `ease.expo`), **ease-in-out for something already on screen moving** (`ease.inOut`, or a spring). Never ease-in on an entrance.
- **Reveals arrive in 0.36s and leave in 0.24s.** Exits run about 30% faster than enters.
- **A slide arrives in 0.55s and leaves in 0.36s**; `slide` and `flip` (full-width travel) get 0.7s / 0.5s.
- **Stagger gaps stay small:** 0.045s between items; SplitText 0.035s a word, 0.018s a character. Start delays on arrival stay under 0.4s.
- **Travel is short:** reveals rise 24px, zoom from 0.96, blur at most 10–12px. Never enter from scale 0.
- **Springs have no bounce** unless the thing is playful (`spring.pop`, 0.2 at most). Morphs use `spring.morph` (0.55s, no bounce).
- **Counters and scrambles run about 1s;** longer and the room waits on a number.
- Reduced motion is handled: the player fades instead of moving, reveals become fades, the World cuts instead of flying, and loops hold still. Keep any motion you write yourself behind `useReducedMotion()`.

## The kit

Layout: `Frame` (a padded flex column filling the canvas; `align`, `justify`, `padding`), `Layer` (a full-canvas layer), `Columns` (`ratio`, `gap`), `Eyebrow`, `Title` (`size`), `Subtitle`, `Card`.

Reveals and motion: `Reveal` (`at`, `until`, `effect`: fade | rise | drop | left | right | zoom | blur | pop), `Enter` (plays once as the slide arrives), `Stagger` (children one after another; `at`, `gap`), `Steps` (a render function of the step), `Morph`, `Float`, `Pulse`, `Spin`, `Drift`, `Marquee`, the `timing`, `ease` and `spring` values behind them, plus `motion` and `AnimatePresence` themselves.

Text: `SplitText` (`by`: word | char | line; `effect`: rise | blur | fade | wave | flip; `at`), `Typewriter`, `Counter` (`to`, `from`, `prefix`, `suffix`, `decimals`), `Scramble`, `GradientText`, `Highlight` (a marker stroke that draws in; `color`, `opacity`).

Backgrounds (put them first, behind a `Frame`): `Aurora`, `GridLines` (`perspective` for a moving floor), `Noise`, `Glow` (`x`, `y`, `color`), `Starfield`.

Code: `Code` (`code`, `lang`, `size`, `highlight`: one list of line numbers per step, so a slide with `steps` walks through the code).

3D (three.js through react-three-fiber): `Scene` (a canvas inside one slide, `camera`, `fov`), `Lights`, and ready objects `Blob`, `Knot`, `Particles` (a galaxy), `Globe`, `Drifting` (slowly turns what it holds). Write your own with `<mesh>`, `useFrame` and `THREE`. Put a `Scene` in a `Layer` behind text, or in one column of `Columns`. For a deck that should feel like one continuous flight, use a World instead (below).

Hooks: `useSlide()` (index, step, steps, direction), `useStep()`, `useTheme()`, `useMode()` (`stage`, `preview` or `thumb`: in `thumb` the slide is a still Library card, so skip heavy work there), `useShot()`.

## A World: one continuous flight

A `Scene` lives inside one slide, so it fades out with it. A **World** is mounted once behind every slide and never remounts: each slide only says where the camera goes and what the particles become, and the World flies there. Slides become words floating over one moving 3D place.

```tsx
// world.tsx: one component, given to defineDeck({ world })
import { Bloom, ParticleMorph, PointerLight, World, forms } from '@slides/kit';

export const shapes = {
  dust: forms.cloud({ radius: 12 }),
  galaxy: forms.galaxy({ radius: 8, arms: 4 }),
  word: forms.text('Hello', { font: '700 220px "Inter"', width: 9 }),
};

export function MyWorld() {
  return (
    <World>
      <ParticleMorph forms={shapes} count={30000} />
      <PointerLight orb />
      <Bloom strength={1} />
    </World>
  );
}
```

```tsx
// deck.ts
export default defineDeck({ ..., transition: 'flow', world: MyWorld, slides: [...] });

// a slide: `shot` is where the World goes. A list gives one shot per step.
export default slide({
  shot: [
    { form: 'galaxy', camera: [0, 4, 14], target: [-3, 0, 0], palette: ['#6f86ff', '#ffcf8a'], spin: 0.06 },
    { camera: [2, 1, 9] },                       // step 1: only the camera moves
  ],
  render: () => <Words />,
});
```

- **Shots add up.** A slide's shot is merged over every shot before it, so name only what changes. Fields: `camera`, `target`, `fov`, `roll`, `form`, `palette` (two colours, the ends of each form's tone), `swirl` (0 still – 1 lively), `spin` (radians a second; 0 turns the cloud back to face the camera, so text forms read), `glow` (bloom), `light` (pointer light colour), `flight` (seconds the camera takes; default 0.6). Add any field of your own and read it with `useShot()` in your own World pieces.
- **The camera smooth-damps** (a critically damped spring): it starts soft, lands on a long ease-out and keeps its speed if the presenter presses again mid-flight. Most of a flight lands in about twice `flight`.
- **Leave room for the words.** The World fills the canvas; aim the camera's `target` to one side (a negative x puts the subject on the right) and keep text on the other, with a soft dark wash behind it.
- **Use `transition: 'flow'`** with a World: the old words blur out in 0.3s while the camera leads, and the new ones settle a beat later.
- **Persistent chrome** (a progress gauge, a running clock) can sit in the World component as plain HTML beside `<World>`: it never remounts, so it glides instead of redrawing.

World pieces:

- `World`: the canvas behind every slide; paints the theme background (or `background`). `parallax` leans the camera toward the pointer.
- `ParticleMorph`: up to 50k particles that morph between `forms` with a staggered ease-in-out, swirling on the way. `count` (24k default), `size`, `blending` (`additive` glows on dark, `normal` draws solid dots for light backgrounds), `reach` and `push` (how the pointer parts them; negative `push` draws them in), `duration` (1.6s).
- `forms`: `cloud`, `sphere`, `galaxy`, `ring`, `helix`, `grid` (`wave`, `lines`), `box`, `text` (any Google font in the deck's `fonts`), `bars` (a bar chart from values 0–1), `points` (your own: `(index, count, random) => [x, y, z, tone]`) and `moved` (offset or scale another form). Forms are built once, in the background, and seeded, so the Library still matches the Stage.
- `PointerLight`: a light that follows the pointer like a torch, smoothly damped; with no pointer (the shared Stage ignores the mouse) it drifts on a slow idle path. It lights meshes; `ParticleMorph` reads the same pointer for its glow. `orb` draws it as a small flare.
- `Bloom`: a glow pass over the whole canvas (three's UnrealBloom). A shot's `glow` eases its strength. Skip it on light backgrounds.
- `Studio`: reflections for metal and gloss, `look="room"` (soft studio) or `"strips"` (light bars on black, for liquid chrome).
- `useWorld().story` (the deck's place as one smooth number: slide index plus step progress), `usePointer()`, `pointerPoint()`, `smoothDamp()`: for driving your own shaders and meshes from `useFrame`.

`PointerLight` and `Bloom` also work inside a slide's `Scene`. Cost: one World canvas is cheaper than a `Scene` per slide; keep particles at 50k or fewer. In `thumb` mode the World renders one still frame, already at the slide's last step.

## Taste

- One idea per slide. A slide is read in three seconds from across a room.
- Large type, few words. Let the speaker notes hold the script.
- One accent colour doing work; everything else quiet.
- Motion explains: reveal in the order you speak, morph what continues, loop only what is alive.
- In a World, the 3D carries the story and the words stay short: one line and at most two reveals per slide.
- Contrast: text on 3D or gradients gets a dark scrim or sits where the background is calm.
- Mark a demo moment with a slide that says what you are about to show; the presenter then clicks into the app window and the Stage shows it live.

## Checking your work

Run `./deck dev <folder>` and open the address it prints in a browser; `?slide=3&step=1` opens a place in it, and the arrow keys step through it. A slide that throws shows its error on the slide itself. `npx tsc -p .` checks the types of every Deck here. Then run `./deck build <folder>`: the Slides app picks up the new build on its own.
