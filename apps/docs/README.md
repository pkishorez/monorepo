# docs

The kestack website, being rebuilt from nothing: pictures first, as few words as possible.

## Big picture

A Kabuki Start app on `@kestack/web-platform`, drawn at the build as static
pages. For now it is one page, `/`, that tells one story as you scroll: the
parts of kestack stack up into a factory, and a city spreads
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
everything around it. The ball has the colour of the big words it becomes: brown by
day and cream at night.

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

The page opens on web-platform's `Spinner`, which is in the built HTML and needs
no script. When the film is ready its two dots become one ball, which drops onto
an empty snowfield, and the first words follow. `use-reel.ts` hands the dots over
and `shared/title.ts` moves the ball. It bounces until the first scroll. Then
Effect grows under it, and it stretches into the letters.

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

## Usage

```bash
pnpm --filter docs dev     # dev server
pnpm --filter docs build   # static pages, in apps/docs/dist
pnpm --filter docs lint
```

How it is deployed is in [docs/ci.md](../../docs/ci.md#staging-and-production).
