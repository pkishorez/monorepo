# Drawing with Snabbdom

Snabbdom draws a Kabuki app with plain function calls, `h('li', …)`, under `@kestack/kabuki/snabbdom`. There is no JSX and no template.

```sh
pnpm add @kestack/kabuki effect snabbdom
```

```ts
import { View, h } from '@kestack/kabuki/snabbdom';
import { Router } from '@kestack/kabuki/snabbdom/routing';

const RowView = View.make(Row, ({ model }) => h('li', model.text));

const ListView = View.make(List, (self) => {
  const leaving = Router.blocker(self, self.model.dirty);
  return h('main', [
    h(
      'ul',
      self.children.rows.map((row) => RowView(row)),
    ),
    Router.link({ to: routes.Home() }, 'Home'),
    Router.outlet(h('p', 'Pick one')),
    leaving.state === 'blocked'
      ? h('button', { on: { click: leaving.proceed } }, 'Leave')
      : null,
  ]);
});
```

`View.app(ListView)` gives `App`: draw it with `mount(element, App())`. `html(App())` is the same tree as text, and `hydrate(element, App())` takes that text's elements over.

**Import `h` from Kabuki.** Snabbdom's own entry reads `window` as it loads, so it fails where the build draws pages.

## Who needs `self`

What reads the app for a View takes its `self`: `readChild`, `readChildren`, `isLive`, `Router.state`, `Router.blocker`, `readPwa`, `isOnline` and `Start.readRuntime`. The View is drawn again when that changes. `Router.link` and `Router.outlet` are drawn where they stand in the tree, so they need none.

`View.part((self) => …)` draws what belongs to no Actor but reads the app, such as a devtool in Start's `around`.

## When it draws

A View draws in the microtask after a change, before the browser paints. However many Messages a burst has, each View draws once, parents before their Children. An `<input>` goes back to what the Model says when an Actor refuses what was typed.

Every View has Snabbdom's `class`, `props`, `attrs`, `dataset`, `style` and `on`. Give modules of your own to `mount`, `hydrate` or `Start.app` as `modules`; they run in the browser alone.

## What it does not do

- **A View returns one element, text or nothing**, never several elements.
- **There is no `root`**: a View animates itself with Snabbdom's `style` hooks, such as `remove`, and a parent cannot hand it a ref.
- **A handler on a View's root** gets the event, and a vnode to read only `elm` of.
- **A View cannot stand inside Snabbdom's `thunk`**, and does not need one: it already draws only when its own Instance changes.
- **A View has one blocker.**
- **A lazy View shows `pending` in its own place**, not over the whole Route.
- **When the Model changes what was typed**, as to upper case, the caret goes to the end.
- **Text typed before the page hydrates** gives way to the Model's.
