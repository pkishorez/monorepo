# Drawing with Preact

Preact draws a Kabuki app with the same names as React, under `@kestack/kabuki/preact`. What the README says of `/react` holds here, but for what is below. How the renderer is written is in [renderers.md](renderers.md#preact).

```sh
pnpm add @kestack/kabuki effect preact preact-render-to-string
```

```tsx
/* @jsxImportSource preact */
import { View } from '@kestack/kabuki/preact';

const SearchView = View.make(Search, ({ model, send }) => (
  <input
    class="search"
    value={model.query}
    onInput={({ currentTarget }) =>
      send({ _tag: 'Typed', text: currentTarget.value })
    }
  />
));
```

The first line says whose JSX the file is written in. Leave it out when the app's `tsconfig.json` has `"jsxImportSource": "preact"`.

`preact-render-to-string` is for Start, which draws the pages with it at the build.

## Where it is not React

- **JSX is Preact's own**: `class`, `onInput` and the DOM's own events.
- **`onChange` on a text field is heard as `onInput`**, on the whole page: `preact/compat`, which Kabuki needs for a late View, does that.
- **A View that throws while a page is drawn at the build fails the build.** React sends the Route's `pending` instead and lets the browser try.
- **React's own libraries need an alias** of `react` to `preact/compat` in the app's build. Motion is not tested with Kabuki's Preact renderer.
