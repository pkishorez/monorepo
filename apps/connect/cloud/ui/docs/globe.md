# How the globe is drawn

It is Canvas 2D, with no WebGL and no library: one picture of dots, drawn again on
each frame. The Computers and the phone are plain elements laid over it, so their
icons stay sharp and follow the theme.

```
globe/
├── globe.tsx    the elements: the canvas, the six Computers, the phone
├── run.ts       the loop: each frame, where everything is; touch, haptics, theme and size
├── story.ts     when each Computer lands, and where the globe looks, for any moment
└── planet/      the ball itself
    ├── sphere.ts    a place on Earth to a place on the screen
    ├── grid.ts      every dot, land or sea
    ├── land.ts      which dots are land
    ├── water.ts     the ripples
    └── painter.ts   draws the dots, the light and the lines
```

- **The story is a function of time.** Nothing is remembered from the last frame, so a
  slow phone skips ahead and never falls behind, and the end meets the start.
- **The ripples are a small simulation**, on a grid laid round the globe. A touch pushes
  the water down there, and each dot takes the height of the water under it.
- **The land** is Natural Earth's 1:110m outlines, which are in the public domain,
  turned into one bit for each dot and packed as text in `land.ts`.
- **Once someone is signed in it is the loader**: `fill` gathers the Computers into the
  phone, and fills its Apps by how far along Connect is. `../open-from.ts` then opens
  Connect out of the phone.
- **With reduced motion** it is one still picture, with everyone connected.
