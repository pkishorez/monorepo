import { html, nothing, render } from 'lit-html';
import { guard } from 'lit-html/directives/guard.js';
import { live } from 'lit-html/directives/live.js';
import { repeat } from 'lit-html/directives/repeat.js';
import { Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Actor, Runtime } from '../../../../core/index.ts';
import { Counter, Lamp, List, Row } from '../../../tests/fixture/actors.ts';
import {
  drawn,
  forgetDraws,
  startAfresh,
} from '../../../tests/fixture/seen.ts';
import { flush } from '../../tests/page.ts';
import { views } from '../../tests/views.ts';
import { Kabuki, View, readChildren } from '../public.ts';

const BUMPED = { _tag: 'Bumped' } as const;

let host: HTMLElement;
beforeEach(() => {
  startAfresh();
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(nothing, host);
  host.remove();
  vi.restoreAllMocks();
});

const show = (node: unknown) => render(node, host);
const text = () => host.textContent;

const Field = Actor.define('Field', {
  model: { text: Schema.String },
  message: { Typed: { text: Schema.String } },
}).build({
  init: () => ({ model: { text: '' } }),
  on: { Typed: ({ text }) => ({ model: { text } }) },
});

const FieldView = View.make(Field, ({ model, send }) => {
  const type = (event: InputEvent) =>
    send({
      _tag: 'Typed',
      text: (event.target as HTMLInputElement).value.replace(/\d/g, ''),
    });
  return html`<input .value=${live(model.text)} @input=${type} /><b
      >${model.text}</b
    >`;
});

describe('a burst of changes', () => {
  it('is drawn once, in the next microtask', async () => {
    const runtime = Runtime.make(Counter);
    show(Kabuki({ of: runtime, view: views.counter }));
    forgetDraws();
    for (let i = 0; i < 5; i++) runtime.root.send(BUMPED);
    expect(text()).toBe('0');
    await Promise.resolve();
    expect(text()).toBe('5');
    expect(drawn()).toEqual({ Counter: 1 });
  });

  it('draws a parent before its Children, each once, at one moment', async () => {
    const runtime = Runtime.make(List);
    const order: Array<string> = [];
    const RowView = View.make(Row, ({ model }) => {
      order.push(model.text);
      return html`${model.bumps}`;
    });
    const ListView = View.make(List, (self) => {
      const { rows } = self.children;
      const bumps = readChildren(self, rows, ({ model }) => model.bumps);
      order.push('list');
      return html`${bumps.join('')}=${repeat(rows, (row) => row.path, RowView)}`;
    });
    show(Kabuki({ of: runtime, view: ListView }));
    order.length = 0;
    runtime.root.children.rows[2]!.send(BUMPED);
    runtime.root.children.rows[0]!.send(BUMPED);
    runtime.root.send({ _tag: 'Retitled', title: 'New' });
    runtime.root.children.rows[0]!.send(BUMPED);
    await Promise.resolve();
    expect(text()).toBe('201=201');
    expect(order).toEqual(['list', 'a', 'c']);
  });

  it('draws nothing that went away in it', async () => {
    const runtime = Runtime.make(Lamp);
    show(Kabuki({ of: runtime, view: views.lamp }));
    forgetDraws();
    runtime.root.children.shade!.send({ _tag: 'Clicked' });
    runtime.root.send({ _tag: 'Toggled' });
    await Promise.resolve();
    expect(text()).toBe('');
    expect(drawn()).toEqual({ Lamp: 1 });
  });
});

describe('a View that throws', () => {
  it('before it read anything, is drawn again by the next change', async () => {
    const runtime = Runtime.make(Counter);
    let broken = true;
    const Frail = View.make(Counter, (self) => {
      if (broken) throw new Error('broke');
      return html`${self.model.count}`;
    });
    show(View.make(Counter, () => 'old')(runtime.root));
    expect(() => show(Frail(runtime.root))).toThrow('broke');
    broken = false;
    runtime.root.send(BUMPED);
    await flush();
    expect(text()).toBe('1');
  });
});

describe('a list in a `guard`', () => {
  it('is passed over while it is the same, and its Children still draw', async () => {
    const runtime = Runtime.make(List);
    let listed = 0;
    const RowView = View.make(Row, ({ model }) => html`${model.bumps}`);
    const ListView = View.make(
      List,
      ({ model, children: { rows } }) =>
        html`<h2>${model.title}</h2>
          ${guard([rows], () => {
            listed += 1;
            return repeat(rows, (row) => row.path, RowView);
          })}`,
    );
    show(Kabuki({ of: runtime, view: ListView }));
    runtime.root.send({ _tag: 'Retitled', title: 'New' });
    runtime.root.children.rows[1]!.send(BUMPED);
    await flush();
    expect(text()).toBe('New010');
    expect(listed).toBe(1);
    runtime.root.send({ _tag: 'Arranged', ids: ['b', 'a'] });
    await flush();
    expect(text()).toBe('New10');
    expect(listed).toBe(2);
  });
});

describe('a field its Actor holds', () => {
  const typed = async (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.setSelectionRange(1, 1);
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await Promise.resolve();
  };

  it('keeps its element, its focus and its caret as it is typed in', async () => {
    const runtime = Runtime.make(Field);
    show(Kabuki({ of: runtime, view: FieldView }));
    const input = host.querySelector('input')!;
    input.focus();
    await typed(input, 'abc');
    expect(host.querySelector('b')!.textContent).toBe('abc');
    expect(host.querySelector('input')).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(1);
  });

  it('shows what the Actor made of what was typed', async () => {
    const runtime = Runtime.make(Field);
    show(Kabuki({ of: runtime, view: FieldView }));
    const input = host.querySelector('input')!;
    await typed(input, 'a1');
    expect(input.value).toBe('a');
  });
});

describe('a part taken off the page and put back', () => {
  it('follows nothing while off, and shows what changed once back', async () => {
    const runtime = Runtime.make(Counter);
    const part = show(Kabuki({ of: runtime, view: views.counter }));
    part.setConnected(false);
    forgetDraws();
    runtime.root.send(BUMPED);
    await flush();
    expect(drawn()).toEqual({});
    expect(text()).toBe('0');
    part.setConnected(true);
    await flush();
    expect(text()).toBe('1');
    runtime.root.send(BUMPED);
    await flush();
    expect(text()).toBe('2');
  });

  it('carries an app on', async () => {
    const App = View.app(views.counter, { name: 'reconnected' });
    const part = show(App());
    await flush();
    App.runtime.runtime!.root.send(BUMPED);
    part.setConnected(false);
    await flush();
    expect(App.runtime.runtime).toBe(null);
    part.setConnected(true);
    await flush();
    expect(App.runtime.runtime?.running).toBe(true);
    App.runtime.runtime!.root.send(BUMPED);
    await flush();
    expect(text()).toBe('2');
  });
});

describe('another Instance in the same place', () => {
  it('is drawn fresh, though no key tells them apart', async () => {
    const one = Runtime.make(Counter);
    const two = Runtime.make(Counter);
    show(Kabuki({ of: one, view: views.counter }));
    const first = host.querySelector('output');
    show(Kabuki({ of: two, view: views.counter }));
    expect(host.querySelector('output')).not.toBe(first);
    forgetDraws();
    one.root.send(BUMPED);
    await flush();
    expect(drawn()).toEqual({});
  });
});

describe('a row taken out of a `repeat`', () => {
  it.for(['View', 'lazy View'])(
    'drawn by a %s, follows nothing and is let go',
    async (kind) => {
      const runtime = Runtime.make(List);
      const followed = new Set<string>();
      const Drawn = View.make(Row, (self) => {
        const { text } = self.model;
        self.place.read([follows(text)], () => 0);
        return html`${text}`;
      });
      const follow = new Map<string, () => () => void>();
      const follows = (row: string) => {
        if (!follow.has(row))
          follow.set(row, () => {
            followed.add(row);
            return () => void followed.delete(row);
          });
        return follow.get(row)!;
      };
      const Lazy = View.lazy(Row, async () => ({ default: Drawn }));
      await Lazy.preload();
      const RowView = kind === 'View' ? Drawn : Lazy;
      const ListView = View.make(
        List,
        ({ children }) =>
          html`${repeat(children.rows, (row) => row.path, RowView)}`,
      );
      show(Kabuki({ of: runtime, view: ListView }));
      expect([...followed]).toEqual(['a', 'b', 'c']);
      runtime.root.send({ _tag: 'Arranged', ids: ['b'] });
      await flush();
      expect(text()).toBe('b');
      expect([...followed]).toEqual(['b']);
    },
  );
});
