# What moves the light

How the pointer, the phone's tilt, the Light and the Lamps are read. Why there
is one Light for a page is in
[ADR 0003](./adr/0003-one-light-per-page-moved-by-pointer-or-tilt.md).

## The Light

The pointer and the tilt are kept once for the whole page, as shares of the
window from 0 to 1. Listening starts with the first canvas and stops with the
last. Each canvas then works out where the Light is in its own uv, which may
be outside it.

- The Light glides after its Source. The first time something aims it, it
  starts there instead of gliding in from the middle.
- It shines fully while something aims it, and at 0.55 at rest.
- With `auto` on a phone, a finger's drag holds the Light. The tilt has it back
  1.5 seconds after the finger last moved.

## The tilt

- Tilting the phone 25° takes the Light from one edge to the other.
- The tilt counts from a rest pose, which follows how the phone is held over
  about 4 seconds.
- Readings come from the sensor as if the phone were upright. They are turned
  to match the screen, so `gamma` is always across it and `beta` along it.
- iOS asks the person first, and only from a tap: it starts in `prompt` until
  `requestTilt()` is called from one. Elsewhere it is `granted` at once. A
  browser with no motion sensors is `unsupported`, and so is the server.

## The pointer

An Effect reads the pointer both as it is and eased, so a light can glide after
it. When it comes back into the canvas, the eased one starts where the pointer
now is, not where it left.

The last 8 presses are kept, for ripples. A drag adds one every 0.07 seconds,
so it leaves a trail.

## Lamps

Each frame, the box of every Lamp is read from the DOM, so one that moves,
grows or hides is lit where it is. A Lamp inside something hidden gives no
light. At most 8 are lit at once, and any more stay dark.

Changing a Lamp's colour, strength or reach updates it in place. It leaves and
joins its canvas again only when its element changes.
