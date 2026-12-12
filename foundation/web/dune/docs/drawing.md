# How a frame is drawn

What the Engine does each time it draws, and the choices behind it that the
code alone does not explain.

## When it draws

```text
paint event ─▶ snapshot texture ─▶ effect 1 ─▶ … ─▶ effect n ─▶ screen
```

The browser fires `paint` when the HTML has changed and a fresh Snapshot is
ready. The Engine copies it in and draws at once, so the canvas never shows
HTML older than the DOM. Nothing is drawn before the first Snapshot.

Between paints it draws again only when something an Effect reads has moved:
the pointer, the Light or a Lamp. An Animated Effect is drawn every frame.

Time stops while the canvas is paused or out of view. One step of it is never
longer than 0.1 seconds, so coming back to a hidden tab does not jump.

## Three programs for one Effect

| Program   | When it runs                                        |
| --------- | --------------------------------------------------- |
| `prepare` | only when the HTML or the Params changed            |
| `memory`  | every frame drawn: reads the last one, writes a new |
| `effect`  | every frame drawn: reads both                       |

Programs are compiled once per definition and kept. Changing a Param only
changes a uniform, so `<HtmlCanvas>` can hand over its Effects on every render
at almost no cost.

- `prepare` draws at half the canvas's width and height. What it holds, a
  height map or a glow, is blurred anyway, and a quarter of the pixels is a
  quarter of the cost each time the HTML changes. `lighting` reads its texture
  65 times a pixel there.
- Memory is kept in half floats where the GPU can draw into them. In 8 bits a
  slow fade stalls between two steps.
- An Effect whose shader does not compile draws the HTML as it is, rather than
  nothing. The error goes to `onError` and the console.
- An Effect with no Params still gets one unused field in its `Params` struct,
  because GLSL refuses an empty one.

## Which way up

A Snapshot holds its top row first. A texture the GPU drew into holds its
bottom row first. So an Effect reading the one before it must flip, and the
first Effect, reading the Snapshot, must not: `u_sourceFlip` says which.

## Colour

Every colour is premultiplied by alpha, the Snapshot's too. The upload asks
for that, because by default WebGL takes colours from the page unmultiplied.
Opaque pixels look the same either way, but anything see-through, such as a
fading element or the soft edge of a letter, would come out too bright and off
in hue.

Why `lighting` works in linear light, and how it keeps a hue, is in
[ADR 0002](./adr/0002-lighting-starts-ambient-and-works-in-linear-light.md).

## The two shapes of the browser's API

Chromium has shipped HTML-in-Canvas in two shapes. `detect` says which one a
browser has.

|                    | `current`                                 | `legacy`                                        |
| ------------------ | ----------------------------------------- | ----------------------------------------------- |
| Where              | Chrome 157 and later                      | Chromium 147–156, with the flag below           |
| The canvas         | `<canvas content="drawable">`             | `<canvas layoutsubtree>`                        |
| The child          | has the `drawable` attribute              | needs nothing                                   |
| Copying the pixels | `texElementSubImage2D`                    | `texElementImage2D`                             |
| The texture        | sized once, then only copied into         | sized by each copy                              |
| Clicks             | `updateElementGeometry` says where to aim | already land, as long as the child is not moved |

The flag is `--enable-features=CanvasDrawElement`. A canvas carries the
attributes of both, and each browser reads its own.

The browser cannot see what a shader did with the HTML, so under the current
API it is told where the HTML ended up. Dune's child fills the canvas, so that
is always the identity transform, in CSS pixels.

## Measuring it

`stats()` times the GPU only where the browser has timer queries, one frame at
a time, and reads the answer on a later frame. `benchmark()` reads one pixel
back after each frame, which makes the browser wait for the GPU: so it measures
a whole frame, whatever the display's refresh rate.

Device pixels per CSS pixel are capped at `maxDpr`, 2 by default, to bound how
many pixels are drawn.
