# @kestack/dune

## 0.0.1

### Patch Changes

- [#136](https://github.com/pkishorez/monorepo/pull/136) [`92af75c`](https://github.com/pkishorez/monorepo/commit/92af75c40c40d8c86138644654b90f65f359d3e3) Thanks [@pkishorez](https://github.com/pkishorez)! - First release. `@kestack/dune` draws real, interactive HTML into a canvas and lights it with shaders, on Chromium's HTML-in-Canvas API.

  **Minor**

  - `defineEffect` writes an Effect as one GLSL function with typed Params. `lighting` is one: a light with shadows, ambient light, and colours that keep their hue.
  - `/react` has `<HtmlCanvas>`, and `<Lamp>` to make any element a light source.
  - `<HtmlCanvas light>` picks what moves the light: the pointer or the phone's tilt by default, or `pointer`, `tilt`, a fixed place, or `off`. Canvases on one page share it.
  - `useTilt` asks iOS for motion access from a tap. `useDuneSupport` says how a canvas draws in this browser: `canvas`, `plain` or `pending`.
