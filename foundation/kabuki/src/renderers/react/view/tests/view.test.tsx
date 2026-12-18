import { StrictMode, act, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root as ReactRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'motion/react';
import { Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Actor, Runtime } from '../../../../core/index.ts';
import {
  Editor,
  Header,
  Lamp,
  List,
  Row,
} from '../../../tests/fixture/actors.ts';
import { Kabuki, View, useChild, useChildren } from '../public.ts';
import type { Handle, ViewProps } from '../types.ts';
import { placesOf } from '../../../../shared/app/index.ts';
import { registry } from '../../../../shared/app/registry.ts';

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

const RowView = View.make(Row, (self) => {
  drew(self);
  return (
    <li {...self.root} data-selected={self.props.selected}>
      {self.model.text}:{self.model.bumps}
    </li>
  );
});

const HeaderView = View.make(Header, (self) => {
  drew(self);
  return <h1>{self.model.clicks}</h1>;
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
const row = (key: string) => `List/rows[${key}]`;

describe('targeted rendering', () => {
  it('keeps the same children while their IDs do not change', async () => {
    const seen: Array<unknown> = [];
    const Watch = View.make(List, (self) => {
      drew(self);
      seen.push(self.children.rows);
      return self.model.title;
    });
    const App = View.app(Watch);
    await act(async () => root.render(<App />));
    await act(() => new Promise((done) => setTimeout(done, 0)));
    await send(LIST, { _tag: 'Retitled', title: 'Renamed' });
    await send(LIST, { _tag: 'Arranged', ids: ['a'] });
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
    await send(LIST, { _tag: 'Arranged', ids: ['b', 'c'] });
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

describe('root', () => {
  it("hands the parent's ref to the element the View spreads it on", async () => {
    let seen: Element | null = null;
    const Parent = View.make(List, (self) => {
      drew(self);
      const { children, model } = self;
      const ref = useRef<HTMLLIElement>(null);
      seen = ref.current;
      return (
        <ul title={model.title}>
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
    <ul title={self.model.title}>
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
    await send(LIST, { _tag: 'Arranged', ids: ['a', 'c'] });
    expect(host.querySelectorAll('li')).toHaveLength(3);
    expect(host.textContent).toContain('b:1');
  });
});

describe('a View given no Child', () => {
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
    expect(renders).toEqual({ [row('a')]: 1, [row('b')]: 1 });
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

describe('where a View is drawn', () => {
  const boxAt = (y: number) => ({ x: 0, y, width: 100, height: 20 });

  const Pair = View.make(Lamp, () => (
    <>
      <p ref={(one) => laid(one, 0)} />
      <p ref={(one) => laid(one, 20)} />
    </>
  ));
  const laid = (element: HTMLElement | null, y: number) => {
    if (element)
      element.getClientRects = () =>
        [boxAt(y)] as unknown as ReturnType<HTMLElement['getClientRects']>;
  };

  it('is a box for each element it draws, until it is gone', async () => {
    const runtime = Runtime.make(Lamp);
    const app = <Kabuki of={runtime} view={Pair} />;
    await mount(app);
    const [place, ...rest] = placesOf(runtime.root);
    expect(rest).toEqual([]);
    expect(place!.boxes()).toEqual([boxAt(0), boxAt(20)]);
    await act(async () => root.render(null));
    expect(placesOf(runtime.root)).toEqual([]);
  });

  it('is two places for two Views, and no box for one that draws nothing', async () => {
    const runtime = Runtime.make(Lamp);
    const None = View.make(Lamp, () => null);
    await mount(
      <>
        <Kabuki of={runtime} view={Pair} />
        <Kabuki of={runtime} view={None} />
      </>,
    );
    expect(placesOf(runtime.root).map((place) => place.boxes().length)).toEqual(
      [2, 0],
    );
  });
});
