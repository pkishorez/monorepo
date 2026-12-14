import { StrictMode, act, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root as ReactRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'motion/react';
import { Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Actor, Runtime } from '../../core/index.ts';
import { Kabuki, View, useChild, useChildren } from '../public.ts';
import type { Handle, ViewProps } from '../types.ts';
import { registry } from '../registry.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let renders: Record<string, number> = {};
let sends: Record<string, (message: never) => void> = {};
const drew = (self: { readonly path: string; readonly send: unknown }) => {
  renders[self.path] = (renders[self.path] ?? 0) + 1;
  sends[self.path] = self.send as (message: never) => void;
};
const send = <M,>(id: string, message: M) =>
  act(() => (sends[id] as (message: M) => void)(message));

let host: HTMLDivElement;
let root: ReactRoot;

beforeEach(() => {
  registry.clear();
  renders = {};
  sends = {};
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const mount = async (app: ReactNode) => {
  await act(async () => root.render(app));
  for (let tries = 0; tries < 50 && !host.firstChild; tries++)
    await act(() => new Promise((done) => setTimeout(done, 0)));
};

const Row = Actor.define('Row', {
  input: Schema.Struct({ text: Schema.String }),
  props: Schema.Struct({ selected: Schema.Boolean }),
  model: Schema.Struct({ text: Schema.String, bumps: Schema.Number }),
  message: Schema.TaggedUnion({ Bumped: {} }),
}).build({
  init: ({ text }) => ({ model: { text, bumps: 0 } }),
  on: {
    Bumped: (_, { model }) => ({
      model: { ...model, bumps: model.bumps + 1 },
    }),
  },
});

const RowView = View.make(Row, (self) => {
  drew(self);
  return (
    <li {...self.root} data-selected={self.props.selected}>
      {self.model.text}:{self.model.bumps}
    </li>
  );
});

const Header = Actor.define('Header', {
  model: Schema.Struct({ clicks: Schema.Number }),
  message: Schema.TaggedUnion({ Clicked: {} }),
}).build({
  init: () => ({ model: { clicks: 0 } }),
  on: {
    Clicked: (_, { model }) => ({ model: { clicks: model.clicks + 1 } }),
  },
});

const HeaderView = View.make(Header, (self) => {
  drew(self);
  return <h1>{self.model.clicks}</h1>;
});

const List = Actor.define('List', {
  model: Schema.Struct({
    ids: Schema.Array(Schema.String),
    next: Schema.Number,
    selected: Schema.String,
    title: Schema.String,
  }),
  message: Schema.TaggedUnion({
    Added: {},
    Removed: { id: Schema.String },
    Selected: { id: Schema.String },
    Retitled: { title: Schema.String },
  }),
}).build({
  init: () => ({
    model: { ids: ['a', 'b', 'c'], next: 0, selected: 'a', title: 'List' },
  }),
  children: {
    header: Actor.child(Header),
    rows: Actor.child(Row, {
      each: ({ model }) => model.ids,
      input: (_, id) => ({ text: id }),
      props: ({ model }, id) => ({ selected: id === model.selected }),
    }),
  },
  on: {
    Added: (_, { model }) => ({
      model: {
        ...model,
        ids: [...model.ids, `n${model.next}`],
        next: model.next + 1,
      },
    }),
    Removed: ({ id }, { model }) => ({
      model: { ...model, ids: model.ids.filter((kept) => kept !== id) },
    }),
    Selected: ({ id }, { model }) => ({ model: { ...model, selected: id } }),
    Retitled: ({ title }, { model }) => ({ model: { ...model, title } }),
  },
});

const ListView = View.make(List, (self) => {
  drew(self);
  const { model, children } = self;
  return (
    <section>
      <h2>{model.title}</h2>
      <HeaderView instance={children.header} />
      <ul>
        {children.rows.map((row) => (
          <RowView key={row.path} instance={row} />
        ))}
      </ul>
    </section>
  );
});

const LIST = 'List';
const HEADER = 'List/header';
const row = (key: string) => `List/rows[${key}]`;

describe('targeted rendering', () => {
  it('draws each Instance once on mount', async () => {
    await mount(<ListApp />);
    expect(renders).toEqual({
      [LIST]: 1,
      [HEADER]: 1,
      [row('a')]: 1,
      [row('b')]: 1,
      [row('c')]: 1,
    });
  });

  it('a Child Message renders only that Child', async () => {
    await mount(<ListApp />);
    renders = {};
    await send(row('b'), { _tag: 'Bumped' });
    expect(renders).toEqual({ [row('b')]: 1 });
    expect(host.textContent).toContain('b:1');
  });

  it("a parent's change that its Children do not see renders only the parent", async () => {
    await mount(<ListApp />);
    renders = {};
    await send(LIST, { _tag: 'Retitled', title: 'Renamed' });
    expect(renders).toEqual({ [LIST]: 1 });
  });

  it('new Props render only the Children whose Props changed', async () => {
    await mount(<ListApp />);
    renders = {};
    await send(LIST, { _tag: 'Selected', id: 'c' });
    expect(renders).toEqual({ [LIST]: 1, [row('a')]: 1, [row('c')]: 1 });
  });

  it('a new key renders the parent and the new Child only', async () => {
    await mount(<ListApp />);
    renders = {};
    await send(LIST, { _tag: 'Added' });
    expect(renders).toEqual({ [LIST]: 1, [row('n0')]: 1 });
  });

  it('keeps the same children while their IDs do not change', async () => {
    const seen: Array<unknown> = [];
    const Watch = View.make(List, (self) => {
      drew(self);
      seen.push(self.children.rows);
      return null;
    });
    const App = View.app(Watch);
    await act(async () => root.render(<App />));
    await act(() => new Promise((done) => setTimeout(done, 0)));
    await send(LIST, { _tag: 'Retitled', title: 'Renamed' });
    await send(LIST, { _tag: 'Added' });
    expect(seen).toHaveLength(3);
    expect(seen[1]).toBe(seen[0]);
    expect(seen[2]).not.toBe(seen[1]);
  });

  it('Handles carry the key from the Model', async () => {
    let keys: ReadonlyArray<string | undefined> = [];
    const Keys = View.make(List, ({ children }) => {
      keys = children.rows.map((kid) => kid.key);
      return null;
    });
    const App = View.app(Keys);
    await act(async () => root.render(<App />));
    await act(() => new Promise((done) => setTimeout(done, 0)));
    expect(keys).toEqual(['a', 'b', 'c']);
  });
});

const ListApp = () => {
  const [App] = useState(() => View.app(ListView));
  return <App />;
};

const Bumps = ({
  rows,
}: {
  readonly rows: ReadonlyArray<Handle<typeof Row>>;
}) => {
  const read = useChildren(rows);
  renders.Bumps = (renders.Bumps ?? 0) + 1;
  seenRows = read;
  return <p>bumps:{read.reduce((sum, kid) => sum + kid.model.bumps, 0)}</p>;
};

const Selected = ({
  rows,
}: {
  readonly rows: ReadonlyArray<Handle<typeof Row>>;
}) => {
  const selected = useChildren(rows, (kid) => kid.props.selected);
  renders.Selected = (renders.Selected ?? 0) + 1;
  return <p>selected:{selected.join(',')}</p>;
};

const Busy = ({ header }: { readonly header: Handle<typeof Header> }) => {
  const busy = useChild(header, (read) => read.model.clicks > 1);
  renders.Busy = (renders.Busy ?? 0) + 1;
  return <p>busy:{String(busy)}</p>;
};

const Clicks = ({ header }: { readonly header: Handle<typeof Header> }) => {
  const read = useChild(header);
  return <p>clicks:{read?.model.clicks}</p>;
};

let seenRows: ReadonlyArray<object> = [];

const ReadingView = View.make(List, (self) => {
  drew(self);
  const { children } = self;
  return (
    <section>
      <Bumps rows={children.rows} />
      <Clicks header={children.header} />
      <Selected rows={children.rows} />
      <Busy header={children.header} />
      <HeaderView instance={children.header} />
      <ul>
        {children.rows.map((kid) => (
          <RowView key={kid.path} instance={kid} />
        ))}
      </ul>
    </section>
  );
});

const ReadingApp = () => {
  const [App] = useState(() => View.app(ReadingView));
  return <App />;
};

describe('a parent View reading its Children', () => {
  it('re-renders only the component that reads, never the parent View', async () => {
    await mount(<ReadingApp />);
    renders = {};
    await send(row('b'), { _tag: 'Bumped' });
    await send(row('c'), { _tag: 'Bumped' });
    expect(host.textContent).toContain('bumps:2');
    expect(renders).toEqual({ Bumps: 2, [row('b')]: 1, [row('c')]: 1 });
  });

  it('given a selector, re-renders only when what it picks changes', async () => {
    await mount(<ReadingApp />);
    renders = {};
    await send(row('b'), { _tag: 'Bumped' });
    await send(HEADER, { _tag: 'Clicked' });
    expect(renders.Selected).toBeUndefined();
    expect(renders.Busy).toBeUndefined();

    await send(HEADER, { _tag: 'Clicked' });
    expect(renders.Busy).toBe(1);
    expect(renders.Selected).toBeUndefined();
    expect(host.textContent).toContain('busy:true');
  });

  it('reads a fixed Child', async () => {
    await mount(<ReadingApp />);
    await send(HEADER, { _tag: 'Clicked' });
    expect(host.textContent).toContain('clicks:1');
  });

  it('reads, and never Sends or reaches further down', async () => {
    await mount(<ReadingApp />);
    expect(Object.keys(seenRows[0]!).sort()).toEqual([
      '_tag',
      'data',
      'model',
      'path',
      'props',
      'state',
    ]);
  });

  it('follows the slot as keys come and go, and stays the same list while none change', async () => {
    await mount(<ReadingApp />);
    const before = seenRows;
    await send(LIST, { _tag: 'Retitled', title: 'Renamed' });
    expect(seenRows).toBe(before);
    await send(LIST, { _tag: 'Removed', id: 'a' });
    expect(seenRows.map((kid) => (kid as { path: string }).path)).toEqual([
      row('b'),
      row('c'),
    ]);
  });
});

describe('only what changed is drawn', () => {
  it('a Message to one leaf draws that leaf alone, under StrictMode', async () => {
    const runtime = Runtime.make(List);
    await act(async () =>
      root.render(
        <StrictMode>
          <Kabuki of={runtime} view={ListView} />
        </StrictMode>,
      ),
    );
    renders = {};
    await act(async () =>
      runtime.at(row('b') as never)!.send({ _tag: 'Bumped' } as never),
    );
    expect(renders).toEqual({ [row('b')]: 2 });
    expect(host.textContent).toContain('b:1');
    await act(async () => root.render(null));
    await runtime.dispose();
  });

  it('a Message to one leaf draws that leaf alone', async () => {
    const runtime = Runtime.make(List);
    await act(async () => root.render(<Kabuki of={runtime} view={ListView} />));
    renders = {};
    await act(async () =>
      runtime.at(row('c') as never)!.send({ _tag: 'Bumped' } as never),
    );
    expect(renders).toEqual({ [row('c')]: 1 });
    await runtime.dispose();
  });
});

const Lamp = Actor.define('Lamp', {
  model: Schema.Struct({ on: Schema.Boolean }),
  message: Schema.TaggedUnion({ Toggled: {} }),
}).build({
  init: () => ({ model: { on: true } }),
  children: {
    shade: Actor.child(Header, { while: ({ model }) => model.on }),
  },
  on: { Toggled: (_, { model }) => ({ model: { on: !model.on } }) },
});

let mounted = 0;
const ShadeView = View.make(Header, (self) => {
  const [first] = useState(() => ++mounted);
  return (
    <h1>
      {first}:{self.model.clicks}
    </h1>
  );
});

const LampView = View.make(Lamp, (self) => (
  <div>
    {self.children.shade && <ShadeView instance={self.children.shade} />}
  </div>
));

describe('a Child made again under the same Path', () => {
  it('is drawn fresh: new DOM and new state', async () => {
    mounted = 0;
    const runtime = Runtime.make(Lamp);
    await act(async () => root.render(<Kabuki of={runtime} view={LampView} />));
    const shade = runtime.root.children.shade!;
    await act(async () => shade.send({ _tag: 'Clicked' }));
    const before = host.querySelector('h1');
    expect(before?.textContent).toBe('1:1');

    await act(async () => runtime.root.send({ _tag: 'Toggled' }));
    expect(host.querySelector('h1')).toBeNull();
    await act(async () => runtime.root.send({ _tag: 'Toggled' }));
    const again = runtime.root.children.shade!;
    expect(again).not.toBe(shade);
    expect(again.path).toBe(shade.path);
    const after = host.querySelector('h1');
    expect(after).not.toBe(before);
    expect(after?.textContent).toBe('2:0');
    await runtime.dispose();
  });
});

const Editor = Actor.define('Editor', {
  model: Schema.Struct({ draft: Schema.String }),
  state: Schema.TaggedUnion({
    Editing: {},
    Saving: { since: Schema.Number },
  }),
  message: Schema.TaggedUnion({
    Typed: { text: Schema.String },
    Saved: {},
  }),
}).build({
  init: () => ({ model: { draft: '' }, state: { _tag: 'Editing' } }),
  states: {
    Editing: {
      on: {
        Typed: ({ text }) => ({ model: { draft: text } }),
        Saved: (_, { at }) => ({ state: { _tag: 'Saving', since: at } }),
      },
    },
  },
});

const EditorView = View.make(Editor, (self) => {
  drew(self);
  const { _tag, state, model } = self;
  return (
    <form>
      <input value={model.draft} readOnly />
      {_tag === 'Saving' ? <p>saving since {state.since}</p> : <p>editing</p>}
    </form>
  );
});

describe('one draw function', () => {
  it('keeps the DOM across a Transition', async () => {
    const App = View.app(EditorView);
    await mount(<App />);
    const input = host.querySelector('input');
    await send('Editor', { _tag: 'Typed', text: 'hi' });
    await send('Editor', { _tag: 'Saved' });
    expect(host.textContent).toContain('saving since');
    expect(host.querySelector('input')).toBe(input);
    expect(input?.value).toBe('hi');
  });
});

describe('root', () => {
  it("hands the parent's ref to the element the View spreads it on", async () => {
    let seen: Element | null = null;
    const Parent = View.make(List, (self) => {
      drew(self);
      const { children } = self;
      const ref = useRef<HTMLLIElement>(null);
      seen = ref.current;
      return (
        <ul>
          <RowView instance={children.rows[0]!} ref={ref} />
        </ul>
      );
    });
    const App = View.app(Parent);
    await mount(<App />);
    await send(LIST, { _tag: 'Retitled', title: 'again' });
    expect(seen).toBeInstanceOf(HTMLLIElement);
  });

  it('lets motion.create animate a View', async () => {
    const MotionRow = motion.create(RowView);
    const Parent = View.make(List, ({ children }) => (
      <ul>
        <MotionRow instance={children.rows[0]!} initial={{ opacity: 0.25 }} />
      </ul>
    ));
    const App = View.app(Parent);
    await mount(<App />);
    expect(host.querySelector('li')?.style.opacity).toBe('0.25');
  });
});

const MotionRow = motion.create(RowView);

const ExitView = View.make(List, (self) => {
  drew(self);
  return (
    <ul>
      <AnimatePresence>
        {self.children.rows.map((kid) => (
          <MotionRow
            key={kid.path}
            instance={kid}
            exit={{ opacity: 0, transition: { duration: 60 } }}
          />
        ))}
      </AnimatePresence>
    </ul>
  );
});

describe('exit', () => {
  it('draws a stopped Instance with its last data while it exits', async () => {
    const App = View.app(ExitView);
    await mount(<App />);
    await send(row('b'), { _tag: 'Bumped' });
    await send(LIST, { _tag: 'Removed', id: 'b' });
    expect(host.querySelectorAll('li')).toHaveLength(3);
    expect(host.textContent).toContain('b:1');
  });

  it('draws nothing for a stopped Instance outside AnimatePresence', async () => {
    const App = View.app(ListView);
    await mount(<App />);
    await send(LIST, { _tag: 'Removed', id: 'b' });
    expect(host.querySelectorAll('li')).toHaveLength(2);
    expect(host.textContent).not.toContain('b:');
  });
});

const Shelf = Actor.define('Shelf', {
  model: Schema.Struct({ ids: Schema.Array(Schema.String), n: Schema.Number }),
  message: Schema.TaggedUnion({ Dropped: {}, Ticked: {} }),
}).build({
  init: () => ({ model: { ids: ['x'], n: 0 } }),
  children: {
    lists: Actor.child(List, { each: ({ model }) => model.ids }),
  },
  on: {
    Dropped: (_, { model }) => ({ model: { ...model, ids: [] } }),
    Ticked: (_, { model }) => ({ model: { ...model, n: model.n + 1 } }),
  },
});

const SummaryView = View.make(List, (self) => {
  drew(self);
  const clicks = useChild(self.children.header, ({ model }) => model.clicks);
  const texts = useChildren(self.children.rows, ({ model }) => model.text);
  return (
    <p {...self.root}>
      {`${self.model.title} ${clicks ?? 'gone'} ${texts.join('') || 'none'}`}
    </p>
  );
});
const MotionSummary = motion.create(SummaryView);

const ShelfView = View.make(Shelf, (self) => {
  drew(self);
  return (
    <AnimatePresence>
      {self.children.lists.map((kid) => (
        <MotionSummary
          key={kid.path}
          instance={kid}
          exit={{ opacity: 0, transition: { duration: 60 } }}
        />
      ))}
    </AnimatePresence>
  );
});

describe('a stopped View', () => {
  it('keeps what it read of its Children while it is drawn', async () => {
    const App = View.app(ShelfView);
    await mount(<App />);
    expect(host.textContent).toBe('List 0 abc');
    await send('Shelf', { _tag: 'Dropped' });
    await send('Shelf', { _tag: 'Ticked' });
    expect(host.textContent).toBe('List 0 abc');
  });

  it('still reads a Child its live parent stopped as gone', async () => {
    const App = View.app(ShelfView);
    await mount(<App />);
    await send('Shelf/lists[x]', { _tag: 'Removed', id: 'b' });
    expect(host.textContent).toBe('List 0 ac');
  });

  it('reads no Child for no Instance, as a Child absent is read', async () => {
    const NONE = undefined as Handle<typeof Header> | undefined;
    const AbsentView = View.make(List, (self) => {
      const clicks = useChild(NONE, ({ model }) => model.clicks);
      const texts = useChildren<typeof Header>([]);
      return <p {...self.root}>{`${clicks ?? 'none'} ${texts.length}`}</p>;
    });
    const App = View.app(AbsentView);
    await mount(<App />);
    expect(host.textContent).toBe('none 0');
  });
});

const SelectView = View.make(List, (self) => {
  drew(self);
  return (
    <ul>
      {self.children.rows.map((kid) => (
        <MotionRow key={kid.path} instance={kid} animate={{ opacity: 1 }} />
      ))}
    </ul>
  );
});

describe('motion.create and memo', () => {
  it('does not draw the View again when only its parent renders', async () => {
    const App = View.app(ExitView);
    await mount(<App />);
    renders = {};
    await send(LIST, { _tag: 'Retitled', title: 'Renamed' });
    expect(renders).toEqual({ [LIST]: 1 });
  });

  it('draws it again when its Props change', async () => {
    const App = View.app(SelectView);
    await mount(<App />);
    renders = {};
    await send(LIST, { _tag: 'Selected', id: 'b' });
    expect(renders).toEqual({ [LIST]: 1, [row('a')]: 1, [row('b')]: 1 });
  });

  it('draws it again when a value in `style` changes', async () => {
    const Styled = View.make(List, (self) => {
      drew(self);
      return (
        <ul>
          <RowView
            instance={self.children.rows[0]!}
            style={{ opacity: self.model.title.length / 10 }}
          />
        </ul>
      );
    });
    const App = View.app(Styled);
    await mount(<App />);
    renders = {};
    await send(LIST, { _tag: 'Retitled', title: 'Lis' });
    await send(LIST, { _tag: 'Retitled', title: 'Lit' });
    expect(renders).toEqual({ [LIST]: 2, [row('a')]: 1 });
  });
});

export const types = () => {
  View.make(Editor, ({ _tag, state }) =>
    _tag === 'Saving' ? state.since : null,
  );
  View.make(
    Editor,
    ({ state }) =>
      // @ts-expect-error `since` exists only in Saving
      state.since,
  );
  View.make(Row, ({ props }) => (props.selected ? 'on' : 'off'));
  View.make(
    Row,
    ({ props }) =>
      // @ts-expect-error Row's Props have no `title`
      props.title,
  );
  const Lamp = Actor.define('Lamp', {
    model: Schema.Struct({ on: Schema.Boolean }),
  }).build({
    init: () => ({ model: { on: false } }),
    children: {
      header: Actor.child(Header),
      shade: Actor.child(Header, { while: ({ model }) => model.on }),
      rows: Actor.child(Row, {
        each: () => ['a'],
        input: (_, id) => ({ text: id }),
        props: () => ({ selected: false }),
      }),
    },
  });
  View.make(Lamp, ({ children }) => [
    children.header.path,
    children.shade?.path,
    children.rows.map((row) => row.key),
    // @ts-expect-error `shade` is there only while its test holds
    children.shade.path,
  ]);
  const self = null! as ViewProps<typeof Row>;
  const aRow = null! as Handle<typeof Row>;
  const aHeader = null! as Handle<typeof Header>;
  return [
    self.root,
    <RowView instance={aRow} />,
    // @ts-expect-error a parent View hands only where to draw: data is Props
    <RowView instance={aRow} selected />,
    // @ts-expect-error a Handle carries its Actor: another's does not fit
    <RowView instance={aHeader} />,
  ];
};
