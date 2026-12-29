# @kestack/brand

Every ke stack logo, black and white: one picture per package and app on a shared tile, and the command that draws each app's favicons and icons from them in every theme.

## Big picture

Every logo in ke stack is the same tile with a different picture on it. The tile is the theme's text colour and the picture is its page colour, so on a light page it is black with a white picture and on a dark page the other way round. There is never a third colour: what tells one logo from another is only its picture.

Each picture is drawn on a 20 × 20 grid in `currentColor`, by these rules: lines 1.4 wide with round ends and joins, bars 2.4 tall with 0.6 corners, and only three shades, full, 0.7 and 0.45, as opacity. A wordmark is the tile, then the name in lowercase. The stack's own logo is the letters "ke" in Nunito Black, kept as an outline so no font is loaded to show it.

Each web-platform theme gets its own favicons in its own two colours and corner roundness. The theme runtime in [`@kestack/web-platform`](../web-platform/README.md) swaps them as the theme changes.

In `src/`, `marks.ts` holds the pictures, `tile.ts` puts one on a tile as SVG text, and `react.tsx` draws one in a page. `scripts/generate.ts` uses them from outside, to write each app's icons. A new picture goes in `marks.ts`, and a change to every tile in `tile.ts`.

## Install

It is private to this monorepo: add `"@kestack/brand": "workspace:*"`.

- `react`: the `Mark` component draws with it.

## Exports

### `@kestack/brand`

| Export            | What it does                                                                |
| ----------------- | --------------------------------------------------------------------------- |
| `MARKS`           | Every mark by id: its name, what its picture is, and the picture as SVG.    |
| `MARK_IDS`        | Every mark's id, in order.                                                  |
| `TILE_RADIUS`     | The corner radius a tile has on a page, on the 20 × 20 grid.                |
| `poweredByBody`   | "Powered by ke stack" as SVG text, in two colours, for a splash screen.     |
| `POWERED_BY_SIZE` | How wide and tall that is.                                                  |
| `radiusOf`        | A theme's corner radius in rem as a tile's corner radius on the grid.       |
| `tileSvg`         | A mark on its tile as SVG text, in two colours, as a favicon is.            |
| `appIconSvg`      | A mark on a tile inside a margin as SVG text, as a macOS app icon is drawn. |
| `maskableSvg`     | A mark with room around it as SVG text, as Android's maskable icon needs.   |

### `@kestack/brand/react`

| Export      | What it does                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------- |
| `Mark`      | A mark on its tile in the page's theme, or `bare`, the picture alone in the text colour, as a tab. |
| `PoweredBy` | "Powered by ke stack" in the page's theme, for the foot of a loading screen.                       |

## Usage

### A logo in a page

The tile reads the web platform's `--foreground` and `--background`, so it follows every theme switch on its own.

```tsx
import { Mark } from '@kestack/brand/react';

<Mark id="kabuki" className="size-5" label="kabuki" />
<TabBarItem aria-label="kabuki" render={<Link to="/kabuki" />}>
  <Mark id="kabuki" bare />
</TabBarItem>
```

- `label` is what a screen reader says. Without it the mark is hidden from one, as a mark beside its name should be.
- `bare` has no tile, as an icon among icons.

### Every app's icons

`pnpm generate` writes each app's icons from its mark, as `scripts/generate.ts` lists them.

```sh
pnpm --filter @kestack/brand brand
```

- A site gets `favicon-<theme>.svg` for every theme, `favicon.svg`, the PNGs a browser, a phone and a PWA ask for, and `favicon.ico`. All but the first are the light theme's, for a page before the theme runtime runs.
- A Mac app gets its `.icns`: the tile is 824 of 1024, with the corners Apple's icon grid gives.
- Connect also gets its splash screens for iOS and Android, and an icon for staging: ink on an off-white tile. Staging's splash on iOS is colored behind the clock.
- Android's maskable icon keeps the picture inside the middle 80%, as a phone may cut off the rest.
- A theme's `oklch(…)` colours are written as `#rrggbb`, which every SVG renderer reads.
- A new mark is one entry in `src/marks.ts`; a new app is one line in `scripts/generate.ts`.
