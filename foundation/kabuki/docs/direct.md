# Drawing with no view library

`src/renderers/direct/` is a proof of concept: Kabuki drawing the page itself. It is in no path of the package and is not published. It is here to show how fast a Renderer can be, and for its API to be tried. Once an app draws with it, it becomes a Renderer like the others, as [renderers.md](renderers.md) describes, or it goes.

```ts
const RowView = View.make(
  Row,
  (html) => html`
    <li class=${({ props }) => (props.selected ? 'on' : 'off')}>
      <span>${({ model }) => model.text}</span>
      <button @click=${({ send }) => send({ _tag: 'Bumped' })}>Bump</button>
    </li>
  `,
);

const NoteView = View.make(Note, {
  Reading: (html) => html`<p>…</p>`,
  Writing: (html) => html`<form>…</form>`,
});

const ListView = View.make(
  List,
  (html) => html`
    <ul>
      ${children((self) => self.children.rows, RowView)}
    </ul>
  `,
);

const { runtime, unmount } = View.mount(document.body, ListView);
```

## How it draws

- A template is written once. What may change is a function in a hole; all else never changes.
- An Instance is drawn as a clone of its template, with one record for it: its nodes, and what each hole last gave.
- When an Instance changes, its holes are read again, once for a burst of Messages, and only those that give something else are written. No other Instance is looked at.
- A hole for Children compares which Instances it holds with those it held, then adds, moves and removes only what differs.
- `.value` and `.checked` are always what the Model says: an edit the app did not take is put back. They are written last, so a select finds its options.
- A View that throws leaves the page as it was, and is drawn again at its Instance's next change.
- One listener for each kind of event is on the host. Which element an event is for is worked out when it comes, so a row has no listener of its own.

## Why it is faster than a Renderer over a library

Every library keeps a tree of its own, so a row is held twice: by its Instance and by the library. Adding 5,000 rows, Lit and Snabbdom take about 15 and 14 ms of script with no View at all, only their own templates; this takes about 11 with a View for each. The core is the same for both.

## What it lacks

- Pages drawn at the build, and taking them over in the browser.
- Lazy Views, error Views, Routes, the PWA's parts, and reading a Child from its parent's View.
- A Snapshot drawn as it was, and an app that opens again on another Runtime.
- Events that do not bubble, or are not in `EVENTS`, and stopping one on its way up.
- A hole for part of an attribute, a listener after Children in the same element, and more than one root element. Each is refused with an error.
