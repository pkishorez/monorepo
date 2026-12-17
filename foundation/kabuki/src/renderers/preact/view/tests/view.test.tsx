/* @jsxImportSource preact */
import { createRef, render } from 'preact';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { renderToString } from 'preact-render-to-string';
import { Context, Effect, Layer, Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Actor, Runtime } from '../../../../core/index.ts';
import { registry } from '../../../../shared/app/registry.ts';
import {
  Counter,
  Editor,
  Header,
  Lamp,
  List,
  Row,
} from '../../../tests/fixture/actors.ts';
import {
  drawn,
  drew,
  forgetDraws,
  sendTo,
} from '../../../tests/fixture/seen.ts';
import { Kabuki, View, useChild, useChildren } from '../public.ts';
import type { Handle, ViewProps } from '../types.ts';

let host: HTMLDivElement;

beforeEach(() => {
  registry.clear();
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(async () => {
  await act(() => render(null, host));
  host.remove();
});

const show = (node: ComponentChildren) => act(() => render(node, host));
const send = (path: string, message: unknown) =>
  act(() => sendTo(path, message));

const LIST = 'List';
const row = (key: string) => `List/rows[${key}]`;

const CounterView = View.make(Counter, (self) => {
  drew(self);
  return <output>{self.model.count}</output>;
});

const RowView = View.make(Row, (self) => {
  drew(self);
  return (
    <li {...self.root} class="row">
      {self.model.text}:{self.model.bumps}
    </li>
  );
});

describe('root', () => {
  it("hands the parent's ref to the element the View spreads it on, and lets go of one it took back", async () => {
    const first = createRef<HTMLLIElement>();
    const second = createRef<HTMLLIElement>();
    const Parent = View.make(List, (self) => {
      drew(self);
      const ref = self.model.title === 'List' ? first : second;
      return <RowView instance={self.children.rows[0]!} ref={ref} />;
    });
    const App = View.app(Parent);
    await show(<App />);
    const li = host.querySelector('li');
    expect(li).toBeInstanceOf(HTMLLIElement);
    expect(first.current).toBe(li);
    await send(LIST, { _tag: 'Retitled', title: 'again' });
    expect(first.current).toBeNull();
    expect(second.current).toBe(li);
  });

  it('draws a View again when a value in `style` changes, and only then', async () => {
    const Styled = View.make(List, (self) => {
      drew(self);
      return (
        <RowView
          instance={self.children.rows[0]!}
          style={{ opacity: self.model.title.length / 10 }}
        />
      );
    });
    const App = View.app(Styled);
    await show(<App />);
    expect(host.querySelector('li')!.style.opacity).toBe('0.4');
    forgetDraws();
    await send(LIST, { _tag: 'Retitled', title: 'Lis' });
    await send(LIST, { _tag: 'Retitled', title: 'Lit' });
    expect(drawn()).toEqual({ [LIST]: 2, [row('a')]: 1 });
    expect(host.querySelector('li')!.style.opacity).toBe('0.3');
  });
});

describe('a component reading Children', () => {
  it('is drawn again by itself, never the View it is in', async () => {
    let reads = 0;
    const Bumps = ({
      rows,
    }: {
      readonly rows: ReadonlyArray<Handle<typeof Row>>;
    }) => {
      reads += 1;
      const all = useChildren(rows, ({ model }) => model.bumps);
      return <p>{all.join('')}</p>;
    };
    const Reading = View.make(List, (self) => {
      drew(self);
      return (
        <>
          <Bumps rows={self.children.rows} />
          <RowView instance={self.children.rows[1]!} />
        </>
      );
    });
    const App = View.app(Reading);
    await show(<App />);
    forgetDraws();
    reads = 0;
    await send(row('b'), { _tag: 'Bumped' });
    expect(host.querySelector('p')!.textContent).toBe('010');
    expect(drawn()).toEqual({ [row('b')]: 1 });
    expect(reads).toBe(1);
  });
});

describe('a Child made again under the same Path', () => {
  it('keeps no hook state of the one before', async () => {
    let mounted = 0;
    const ShadeView = View.make(Header, () => {
      const [first] = useState(() => ++mounted);
      return <h1>{first}</h1>;
    });
    const LampView = View.make(Lamp, ({ children }) =>
      children.shade ? <ShadeView instance={children.shade} /> : null,
    );
    const runtime = Runtime.make(Lamp);
    await show(<Kabuki of={runtime} view={LampView} />);
    expect(host.textContent).toBe('1');
    await act(() => {
      runtime.root.send({ _tag: 'Toggled' });
      runtime.root.send({ _tag: 'Toggled' });
    });
    expect(host.textContent).toBe('2');
    await runtime.dispose();
  });
});

describe('batching', () => {
  it('draws Messages Sent in one turn once, in a microtask, before any paint', async () => {
    const runtime = Runtime.make(Counter);
    await show(<Kabuki of={runtime} view={CounterView} />);
    forgetDraws();
    runtime.root.send({ _tag: 'Bumped' });
    runtime.root.send({ _tag: 'Bumped' });
    expect(host.textContent).toBe('0');
    await Promise.resolve();
    expect(host.textContent).toBe('2');
    expect(drawn()).toEqual({ Counter: 1 });
    await runtime.dispose();
  });

  it('draws a Message that came between the first draw and its effects', async () => {
    const runtime = Runtime.make(Counter);
    render(<Kabuki of={runtime} view={CounterView} />, host);
    runtime.root.send({ _tag: 'Bumped' });
    await expect.poll(() => host.textContent).toBe('1');
    await runtime.dispose();
  });
});

describe('useRuntime', () => {
  it('has no Runtime on a server, and one object drawn on each change in a browser', async () => {
    const App = View.app(CounterView);
    const each = new Set<object>();
    const Probe = () => {
      const app = App.useRuntime();
      each.add(app);
      return <i>{String(app.runtime?.snapshot.root.model.count)}</i>;
    };
    const both = (
      <>
        <App />
        <Probe />
      </>
    );
    expect(renderToString(both)).toContain('<i>undefined</i>');
    await show(
      <>
        <App />
        <Probe />
      </>,
    );
    const read = () => host.querySelector('i')!.textContent;
    await send('Counter', { _tag: 'Bumped' });
    expect(read()).toBe('1');
    await send('Counter', { _tag: 'Bumped' });
    expect(read()).toBe('2');
    expect(each.size).toBe(1);
  });
});

describe('its Layer', () => {
  class Clock extends Context.Service<
    Clock,
    { readonly now: Effect.Effect<number> }
  >()('test/Clock') {}
  const Timed = Actor.define('Timed', { requires: [Clock] }).build({
    workers: { tick: { run: () => Effect.flatMap(Clock, () => Effect.never) } },
  });
  const TimedView = View.make(Timed, () => null);

  it('is asked for once the tree Requires something, and only then', () => {
    View.app(CounterView);
    const layer = Layer.succeed(Clock, { now: Effect.succeed(0) });
    View.app(TimedView, { layer });
    // @ts-expect-error the tree Requires Clock: a Layer must give it
    View.app(TimedView);
    expect(true).toBe(true);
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
  View.make(
    Row,
    ({ props }) =>
      // @ts-expect-error Row's Props have no `title`
      props.title,
  );
  View.make(Lamp, ({ children }) => [
    children.shade?.path,
    // @ts-expect-error `shade` is there only while its test holds
    children.shade.path,
  ]);
  const Draft = Actor.define('Draft', {
    model: Schema.Struct({ text: Schema.String }),
    message: { Typed: { text: Schema.String } },
  }).build({ init: () => ({ model: { text: '' } }) });
  View.make(Draft, ({ model, send, root }) => (
    <div {...root} class="field">
      <svg {...root} />
      <input
        value={model.text}
        onInput={(event) =>
          send({ _tag: 'Typed', text: event.currentTarget.value })
        }
      />
    </div>
  ));
  const NONE = undefined as Handle<typeof Header> | undefined;
  View.make(List, () => useChild(NONE, ({ model }) => model.clicks));
  const self = null! as ViewProps<typeof Row>;
  const aRow = null! as Handle<typeof Row>;
  const aHeader = null! as Handle<typeof Header>;
  const runtime = null! as Runtime<typeof Counter>;
  return [
    self.root,
    <RowView key="a" instance={aRow} />,
    // @ts-expect-error a parent View hands only where to draw: data is Props
    <RowView instance={aRow} selected />,
    // @ts-expect-error a Handle carries its Actor: another's does not fit
    <RowView instance={aHeader} />,
    // @ts-expect-error a View of another Actor cannot draw this Runtime
    <Kabuki of={runtime} view={RowView} />,
  ];
};
