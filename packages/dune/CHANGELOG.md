# @kestack/dune

## 0.0.1

### Patch Changes

- [#136](https://github.com/pkishorez/monorepo/pull/136) [`92af75c`](https://github.com/pkishorez/monorepo/commit/92af75c40c40d8c86138644654b90f65f359d3e3) Thanks [@pkishorez](https://github.com/pkishorez)! - First release. `@kestack/dune` draws real, interactive HTML into a canvas and lights it with shaders, on Chromium's HTML-in-Canvas API.

  **Minor**

  - `defineEffect` writes an Effect as one GLSL function with typed Params.
  - `lighting` is one such Effect: a light with shadows, ambient light, and colours that keep their hue.
  - `@kestack/dune/react` has `<HtmlCanvas>`, and `<Lamp>` to make any element a light source.
  - `<HtmlCanvas light>` picks what moves the light: the pointer on a desk and the phone's tilt in a hand by default, or `pointer`, `tilt`, a fixed place, or `off`. The light lives in the window, so canvases on one page share it.
  - `useTilt` (and `requestTilt` without React) asks iOS for motion access from a tap.
  - `useDuneSupport` says how a canvas draws in this browser: `canvas`, `plain` or `pending`.

  **Patch**

  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.
