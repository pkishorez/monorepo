# @kestack/use-gesture

Touch gestures for React on the web: every finger of a touch in nested Gesture Zones, as Motion values, and the Swipe, Sidebar, Back and Forward Swipes and Pull to Refresh built on them.

## Big picture

An app that wants a sidebar you swipe open, a list you pull to refresh, or
a row you swipe aside has to take touches away from the browser without
breaking scrolling, clicks, or the other gestures on the same screen. This
package does that part once. A `GestureProvider` follows every finger, and
`GestureZone`s mark the areas where the app owns touch; the browser keeps
every touch no zone wants.

`useGesture` is the general hook: it reports every finger of a touch as
Motion values and never decides what the touch means, so it can build any
gesture: a pan, a pinch, a two-finger swipe. `useSwipe` reads one meaning
from it, and `useSidebar`, `useBackSwipe`, `useForwardSwipe` and
`usePullToRefresh` are whole behaviours built from swipes. Reach for the most specific one that fits.

It is for the browser alone, built on React and Motion. It used to be a
platform-free core with its web side in `@kestack/web-platform`; that
split served an Expo app that is gone, so the two are one package again
([ADR 0017](./docs/adr/0017-one-package-for-the-web.md)).
Web Platform's blocks, such as the Thumb Picker and the swipe row, are
built on this package.

How the parts fit together is in [docs/story.md](./docs/story.md). How a
touch is shared with the browser is in [docs/touch.md](./docs/touch.md), and
why each Pattern feels as it does is in
[docs/patterns.md](./docs/patterns.md).

The language is in [CONTEXT.md](./CONTEXT.md), and the decisions that shaped
it are in [docs/adr/](./docs/adr/). They are numbered from 0002 because 0001
was ui-toolkit's, for its since-removed Native block. The agent guide is
[SKILL.md](./SKILL.md).

## Install

```sh
pnpm add @kestack/use-gesture react
```

- `react`: the provider, the zones and every hook are React.

## Exports

### `@kestack/use-gesture`

| Export             | What it does                                                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GestureProvider`  | Follows every finger for the Gesture Zones inside it and runs one Gesture at a time; put one at the root. `reducedMotion` says whether what is let go of goes to its place at once; without it, the device's setting does.                          |
| `GestureZone`      | A `div` where the app can own touch; zones nest, and a Gesture is heard by its zone and each zone around it. It keeps its own `data-slot`. It needs a box of its own: iOS lets only a box cancel a touchmove, so never give it `display: contents`. |
| `useGesture`       | Reads every finger of each Gesture its nearest zone hears, as Motion values, and never classifies it.                                                                                                                                               |
| `useSwipe`         | The Swipe: fingers moving one way, with live offset, velocity and whether letting go now would Commit.                                                                                                                                              |
| `useSidebar`       | A panel that follows a swipe open or shut from one side of the screen and settles by the finger's momentum.                                                                                                                                         |
| `useBackSwipe`     | A stacked screen dragged 1:1 off to the right, which leaves past 40% of its width or on a flick, then goes back.                                                                                                                                    |
| `useForwardSwipe`  | The screen just gone back from, drawn back in 1:1 from the right edge by a swipe left, to go forward to it.                                                                                                                                         |
| `usePullToRefresh` | A swipe down at the top of a list that the indicator follows, refreshing when let go past its distance.                                                                                                                                             |
| `tension`          | Capped tension: px pulled past a limit, as the px something moves, each giving less and never reaching it.                                                                                                                                          |
| `createVelocity`   | How fast something is let go of, in px/s, steady over the last 100ms and 0 once it rests: `add(time, value)` as it moves, then `at(time, value)`.                                                                                                   |

### `@kestack/use-gesture/types`

Types only, with no runtime values: `Pointer` and `Pointers`, for code that
names a finger or every finger of a Gesture, `Direction`, for code that
names the way a touch moved, and each hook's options and result, such as
`SidebarOptions`, `BackSwipe` and `SwipeRelease`, for code that passes them
on.

## Usage

### A sidebar the whole screen can swipe open

The app is one zone at the root. `useSidebar`, anywhere inside it, follows a
swipe from its side and gives the values to draw it with. This is the docs
site's own layout and mobile menu, cut down.

```tsx
import { GestureProvider, GestureZone, useSidebar } from '@kestack/use-gesture';
import { motion } from 'motion/react';

export function Layout({ children }: { readonly children: ReactNode }) {
  return (
    <GestureProvider>
      <GestureZone className="flex min-h-dvh flex-col">
        <Menu />
        {children}
      </GestureZone>
    </GestureProvider>
  );
}

function Menu() {
  const { x, progress, open, setOpen } = useSidebar({
    side: 'left',
    width: 280,
  });
  return (
    <>
      <motion.div
        style={{ opacity: progress }}
        onClick={() => setOpen(false)}
      />
      <motion.nav style={{ x }} aria-hidden={!open} />
    </>
  );
}
```

- A swipe right anywhere opens it and a swipe left anywhere shuts it; it
  settles open or shut by where the finger's momentum would carry it.
- Its side's edge is its own, so the browser's back swipe never starts
  there while it is enabled.
- A list that can still scroll keeps a touch that scrolls it.

### A stacked screen swiped back

`useBackSwipe` drags the top screen off to the right, 1:1, from anywhere on
it. The screen below reads `progress` for its parallax and dim.

```tsx
const back = useBackSwipe({ enabled: canGoBack, onBack: () => router.back() });
const belowX = useTransform(back.progress, (p) => `${-25 * (1 - p)}%`);
const dim = useTransform(back.progress, (p) => 0.1 * (1 - p));

<motion.div inert style={{ x: belowX }}>{below}<motion.div style={{ opacity: dim }} /></motion.div>
<motion.div style={{ x: back.x }}>{top}</motion.div>
```

- It leaves when its momentum would carry it past 40% of the width, or on a
  500 px/s flick, unless it was moving back faster than 100 px/s or the
  finger came back more than 10px from the furthest point it reached.
- It springs off, seeded with the release's velocity, and only then calls
  `onBack`; `back()` does the same from rest, for a back button. With
  `springOff: false` it calls `onBack` at once with where the screen was
  and how fast, and leaves the screen there, for a stack that draws the
  rest of the way itself so the screen below can be taken at once.
- Fingers take it from wherever it is, even short of rest while it still
  settles in; `onTake` says so, to stop anything else moving it. `width`
  may be a function, read as fingers take it, for a screen narrower than
  the viewport.
- `useForwardSwipe` is the same the other way: a swipe left draws the
  screen ahead in from the right edge (`in`, `progress`), and past 40%,
  or on a flick, calls `onForward` at once. It keeps the right edge from
  the browser's own forward swipe.
- Pulled left of rest, it gives with capped tension, never past 16px. It
  keeps the left edge from the browser's own back swipe, and swallows the
  click under a release that moved it.

### A row swiped aside

`useSwipe` follows fingers moving one way and decides as they lift. This is
the swipe row recipe in `@kestack/web-platform`, cut down.

```tsx
const swipe = useSwipe({
  direction: 'left',
  travel: () => ({ span: width }),
  onPass: () => tap(),
  onCommit: ({ velocity }) => void leave(velocity),
  onCancel: home,
});

useMotionValueEvent(swipe.offset, 'change', (offset) => x.set(-offset));
useMotionValueEvent(swipe.willCommit, 'change', setArmed);
```

- It wants only its own Direction: a swipe right, or up and down, is left
  to the zones around it and to the list's scroll.
- `offset`, `velocity` and `willCommit` are Motion values, so following the
  finger never re-renders React.
- `travel` says how far the row has to go, and the row then Commits as every
  Pattern does: at 40% of the way with its momentum, or on a 500 px/s flick,
  and never once the finger came back more than 10px.
- `onPass` runs as the finger crosses the point where letting go will Commit,
  and again as it comes back over it: the moment for a haptic. Every Pattern
  has it too.
- It Cancels with a reason, such as `short`, `reversed` or `interrupted`.

### Any gesture, from every finger

`useGesture` reports fingers and nothing else, so it builds what no hook
here does. The image viewer recipe pans, pinches and swipes between images
with it.

```tsx
useGesture({
  directions: 'all',
  onStart: (pointers) => take(pointers),
  onPointer: (_pointer, pointers) => take(pointers),
  onEnd: (pointers, { interrupted, preventClick }) => {
    const [only] = pointers.values();
    if (interrupted || only === undefined) return image.settle();
    if (Math.abs(only.dx.get()) >= 80) {
      preventClick();
      image.next();
    }
  },
});
```

- `directions: 'all'` takes the touch whichever way it first moves; without
  `directions` or `captures` the hook only watches.
- Each finger's `x`, `y`, `dx` and `dy` are Motion values; `onPointer`
  fires only as a finger lands or lifts.
- `interrupted` is set when the browser or another zone took the touch.
