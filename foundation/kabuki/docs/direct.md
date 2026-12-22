# Direct HTML

Direct draws a Kabuki Actor tree in the browser. An Actor can still run on a server without a DOM. Only its View imports Direct. The renderer supports client routing and live or saved state. It has no SSR, hydration, lazy Views, Start or PWA entry points.

Use `@kestack/kabuki/direct/html` for HTML and SVG. Existing imports of `View` through `@kestack/kabuki/direct` work unchanged. The corresponding `/types` and `/routing/types` paths provide types.

The `direct/shared` folder schedules updates, tracks Instance reads and subscriptions, and computes which keyed rows can stay in place. The `direct/html` folder owns DOM templates, element types, event delivery, node movement and browser routing.

## Mount a View

```ts
import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Html } from '@kestack/kabuki/direct/html';

const Counter = Actor.define('Counter', {
  model: { count: Schema.Number },
  message: { Bumped: {} },
}).build({
  init: () => ({ model: { count: 0 } }),
  on: { Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }) },
});

const CounterView = Html.make(Counter, (h) =>
  h.button
    .type('button')
    .on('click', { _tag: 'Bumped' })
    .children('Count ', (self) => self.model.count),
);

const mounted = Html.mount(document.body, CounterView);
```

Call `mounted.unmount()` when the host goes away. To share an app across mounts, make `const App = Html.app(CounterView)` once and mount `App()` in each host. The last unmount releases the app. Pass a Layer in the setup when the Actor requires one. Set `inspect: true` there to register DOM locations for DevTools.

To display an existing Runtime or Snapshot, import `Kabuki` from the same path and mount `Kabuki({ of: runtime, view: CounterView })`. The caller owns that Runtime. A Snapshot ignores Messages. Use `isLive(self)` to distinguish the two.

## What changes

Direct calls the builder once per View template on first use and clones its DOM for each Instance. Put changing values in functions. For distinct State layouts, pass a record of builders keyed by State tag to `Html.make`. A switch to a different builder replaces that View’s nodes.

A Message wakes the Instance’s own Views. Direct batches notifications in a microtask, checks which top-level fields the View read and reevaluates its bindings if needed. It skips unchanged DOM writes. Two bindings that both read the Model can both run when one Model field changes.

Each draw tracks reads against its own snapshot. Direct creates the Message sender on first use and reuses it across draws. Event listeners are kept on their element, not in a `WeakMap`, because a map with an entry for every row slows each garbage collection. Each template records which bindings need cleanup once for all its clones.

Use `h.child` for one optional Child. Direct keeps its nodes while the Instance stays the same and releases its View when it changes or disappears. Use `h.children` for a keyed list that can reorder.

A single-root `h.when` branch with static content needs no subscription of its own. When its only dynamic value is text, the parent tracks that text alongside the condition. While the branch stays active, Direct updates the same text node. Branches with events, refs, multiple bindings or nested Views keep their own subscriptions and cleanup.

```ts
const RowView = Html.make(Row, (h) =>
  h.li
    .class((s) => (s.props.selected ? 'on' : 'off'))
    .children(
      h.button.on('click', { _tag: 'Bumped' }).children(
        (s) => s.model.text,
        ' ',
        (s) => s.model.bumps,
      ),
    ),
);
const ListView = Html.make(List, (h) =>
  h.ul.children(h.children((s) => s.children.rows, RowView)),
);
```

Use `h.child` for a single optional Child. Direct keys by Instance, so a reorder moves existing nodes. Every listed Child mounts. Use `readChild(self, handle, select)` or `readChildren(self, handles, select)` when a parent displays Child data.

## Elements and events

- Build HTML and SVG with `h.div`, `h.svg`, `h.circle` and the other tag names. Strings become text. Use `.attr`, `.prop`, `.style` and `.class` for dynamic values.
- Use `.role('status')` and `.aria('live', 'polite')` for accessibility. Literal `role` and `aria-*` attributes have the same checks. Other `.attr` names remain open for custom attributes. Use `.prop` to check a DOM property name and its value against the element type.
- Element helpers follow the tag, so `h.input.value('')` and `h.a.href('/')` are valid. Void elements such as `input` cannot take children.
- `.on` accepts a Message or a function of the event payload and current View data. Return `undefined` to send nothing. For example, `h.input.value(s => s.model.draft).on('input', ({ value }) => ({ _tag: 'Typed', draft: value }))`. Handled submits prevent the browser default.
- `.value` and `.checked` keep controls in sync with the Model, including rejected edits. Text composition can finish before Direct restores a value.
- Use `h.fragment(...items)` for several roots, `h.when(test, yes, no)` for a branch and `h.portal(() => target, content)` for another host. A live element’s `.ref(element => cleanup)` runs after insertion and may return a cleanup function.
- `h.boundary(content, (error, retry) => fallback)` handles errors drawing that branch. Event handlers and asynchronous work are outside the boundary.

## Routes

Import `Router` from `@kestack/kabuki/direct/html/routing`. Use the shared `Router.define` and `Router.browser` or `Router.memory`. Give `Router.mount(routes, tree)` the Views and layouts, then mount the returned View with the navigation Layer.

```ts
const ShellView = Html.make(ShellLive, (h) =>
  h.main.children(
    Router.link(h, { to: routes.Settings({}), children: 'Settings' }),
    Router.outlet(h, h.p.children('Home')),
  ),
);
```

Read navigation and metadata with `Router.state<typeof routes>(self)`. Use `Router.blocker(h, when, draw)` for unsaved work. The [routing fixture](../src/renderers/direct/html/tests/routed.ts) shows nested outlets, layouts, pending content, errors and retry.
