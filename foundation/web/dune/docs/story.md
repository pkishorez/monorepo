# The story of Dune

Dune has one job: draw real HTML through shaders, and leave it real. You see
light moving over a page. The page still clicks, types and reads aloud.

## The parts

```text
core                 draws, without React
  effect             says what an Effect is
  lighting           the ready-made Effect
  engine             draws one canvas
    snapshot         copies the HTML in as a picture
    inputs           reads the pointer, the light and the lamps
    passes           runs the Effects in order
    gpu              builds and runs shader programs
react                wraps the core in components
  canvas             makes the Engine
    lamp             makes an element give off light
  tilt               asks to read the phone's tilt
```

## How they work together

The browser paints the HTML. `snapshot` copies that picture into the GPU, and
tells the browser where the HTML is drawn, so a click lands on the real
button. `inputs` says where the pointer, the light and the lamps are. `passes` runs
each Effect over the picture, one after the other, and the last one draws to
the screen. The `engine` holds these together, and draws only when something
has changed. How a frame is drawn, and what the browser does differently from
version to version, is in [docs/drawing.md](./drawing.md). What moves the light
is in [docs/inputs.md](./inputs.md).

`react` adds no drawing. `canvas` makes an Engine and gives it your HTML. A
`lamp` hands its element to the canvas around it.

## The doors

A part uses only the parts below it. Three parts are used from beside, so
each is a door, named in [monoverse.json](../monoverse.json):

- **core**: `react` is built on it. The core never knows of React.
- **effect**: `lighting` is written as one, and the `engine` runs any.
- **gpu**: `passes` runs the programs, and `inputs` sets its values on them.

There are no exceptions.

## Where a change goes

| A change like this                         | goes here         |
| ------------------------------------------ | ----------------- |
| Lamps fade with distance                   | `lighting`        |
| The pointer glides slower                  | `engine/inputs`   |
| The browser changes its HTML-in-Canvas API | `engine/snapshot` |
| Effects skip a pass they do not need       | `engine/passes`   |
| A new GLSL helper for every Effect         | `engine/gpu`      |
| A new kind of Param                        | `effect`          |
| `<HtmlCanvas>` takes a new prop            | `react/canvas`    |
