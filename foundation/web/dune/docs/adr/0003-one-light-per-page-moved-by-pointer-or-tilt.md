# One Light per page, moved by the pointer or the tilt

The Light is no longer the pointer over one Canvas. It lives in the window, as a share of its width and height, and each Canvas only says where that is in its own uv, which may lie outside it. Its Source moves it: `auto`, the default, is the pointer under a mouse and the phone's Tilt otherwise, with a finger's drag taking over while it moves. Effects read it as `u_light` and `u_lightOn`; the pointer's own uniforms stay for Effects such as a ripple that answer the pointer itself.

## Considered Options

- **Keep the light on the pointer, per Canvas**: rejected. A page built from several canvases showed a light that stopped at each edge and dimmed whenever the pointer crossed into the next, and a phone had no pointer to move it at all.
- **Tilt as an absolute angle**: rejected. A phone held at 40° in the hand, or flat on a table, pinned the light to one side. The rest pose follows how the phone is held over a few seconds, so only a tilt from it moves the light.
- **Ask for motion access on the first touch, by itself**: rejected. iOS shows its prompt only from a tap the person meant for it; `useTilt` hands the page `request` to call from its own button.

## Consequences

- Canvases on one page agree on where the light is: it passes from one to the next.
- `lighting` reads `u_light`; an Effect of its own can read either the Light or the pointer.
- On iOS a page shows a button to let the tilt in; until then a finger's drag moves the light.
