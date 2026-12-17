# Drawing with Lit

Lit draws a Kabuki app with `lit-html` templates, under `@kestack/kabuki/lit`. It uses no `LitElement`, and makes no custom elements.

```sh
pnpm add @kestack/kabuki effect lit-html @lit-labs/ssr @lit-labs/ssr-client
```

The two `@lit-labs` packages are for Start: the first draws the pages at the build, the second hydrates them.

```ts
import { html, nothing } from 'lit-html';
import { repeat } from 'lit-html/directives/repeat.js';
import { View } from '@kestack/kabuki/lit';
import { Router } from '@kestack/kabuki/lit/routing';

const RowView = View.make(Row, ({ model }) => html`<li>${model.text}</li>`);

const ListView = View.make(
  List,
  (self) => html`
    <ul>
      ${repeat(
        self.children.rows,
        (row) => row.path,
        (row) => RowView(row),
      )}
    </ul>
    <a href=${Router.link(self, { to: routes.Home() })}>Home</a>
    ${Router.outlet(self, html`<p>Pick one</p>`)}
    ${Router.blocker(self, self.model.dirty, (leaving) =>
      leaving.state === 'blocked'
        ? html`<button @click=${leaving.proceed}>Leave</button>`
        : nothing,
    )}
  `,
);
```

`View.app(ListView)` gives `App`: draw it with `render(App(), element)`, and reach the running app at `App.runtime`.

## `self` goes first

Lit has no context, so a View hands its `self` to whatever reads the app: `readChild`, `readChildren`, `isLive`, `Router.state`, `Router.link`, `Router.outlet`, `Router.blocker`, `readPwa` and `isOnline`. What was read draws that View again when it changes.

Draw a list with `repeat`, keyed by the Child's `path`. A plain `map` keeps its elements by position, so a moved row would be made again.

A View that draws a long list, and is often drawn again for something else, can have lit pass over the list while it is the same:

```ts
import { guard } from 'lit-html/directives/guard.js';

guard([children.items], () =>
  repeat(children.items, (item) => item.path, ItemView),
);
```

Name everything the list is drawn from in the first argument. Each Child is still drawn again by its own changes.

## When it draws

A View draws in the microtask after a change, before the browser paints. However many Messages a burst has, each View draws once, parents before their Children.

## What it does not do

- **A field is not held to the Model.** If an Actor refuses what was typed and nothing it draws changes, the field keeps it. When the View does draw, lit's `live()` puts the Model's value back.
- **There is no `root`**: a parent cannot hand a Child's element a ref or a style, and a Child that leaves is gone at once, with no exit animation.
- **A lazy View shows `pending` in its own place**, not over the whole Route.
- **`data-active` is on a Link only once the page runs**, so a static page does not have it.
- **Hydrating compares the templates, not their text.** Where the templates differ the page is drawn afresh, with a warning; where only the text does, lit does not see it. A host that strips HTML comments makes every page draw afresh.
- **An `@click` that stops a Link's move is written before its `href`.**
