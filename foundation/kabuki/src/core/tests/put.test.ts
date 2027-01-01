import { Schema } from 'effect';
import { expect, it } from 'vitest';
import { Actor, Runtime, Snapshot } from '../index.ts';

const Menu = Actor.define('Menu', {
  props: { isOpen: Schema.Boolean },
  model: { tab: Schema.String },
  message: { Closed: {} },
  emits: { Closed: {} },
}).build({
  init: () => ({ model: { tab: 'first' } }),
  on: { Closed: () => ({ emit: { _tag: 'Closed' } }) },
});

const Bar = Actor.define('Bar', {
  model: { text: Schema.String, isOpen: Schema.Boolean },
  state: { Still: {}, Talking: { words: Schema.String } },
  message: { MenuClosed: {} },
}).build({
  init: () => ({
    model: { text: '', isOpen: false },
    state: { _tag: 'Still' },
  }),
  on: { MenuClosed: () => ({ model: { isOpen: false } }) },
  children: {
    menu: Actor.child(Menu, {
      while: ({ state }) => state._tag === 'Still',
      props: ({ model }) => ({ isOpen: model.isOpen }),
      emits: { Closed: () => ({ _tag: 'MenuClosed' }) },
    }),
  },
});

const first = Snapshot.init(Bar);

it('puts a Model, State and a Child’s own into a Snapshot, and hands the Child its Props', () => {
  const open = Snapshot.put(Bar, first, first.root.path, {
    model: { isOpen: true },
    children: { menu: { model: { tab: 'second' } } },
  });
  expect(open.root.model).toEqual({ text: '', isOpen: true });
  expect(open.root.children.menu).toMatchObject({
    props: { isOpen: true },
    model: { tab: 'second' },
  });
  const state = { _tag: 'Talking', words: 'hello' };
  const talking = Snapshot.put(Bar, open, first.root.path, { state });
  expect(talking.root.state).toEqual(state);
  expect(talking.root.children.menu).toBeUndefined();
  expect(first.root.model.isOpen).toBe(false);
});

it('refuses what the Actor can’t hold, and a Child that is not there', () => {
  const talking = { _tag: 'Talking', words: 'hello' };
  const put = (given: Parameters<typeof Snapshot.put>[3]) => () =>
    Snapshot.put(Bar, first, first.root.path, given);
  expect(put({ model: { text: 3 } })).toThrow('the Model put at Bar');
  expect(
    put({
      state: talking,
      children: { menu: {} },
    }),
  ).toThrow('Bar has no Child menu in Talking');
});

it('answers a Message on a Snapshot only when asked to, up to the parent', () => {
  const open = Snapshot.put(Bar, first, first.root.path, {
    model: { isOpen: true },
  });
  const closedOn = (answers: boolean) => {
    const runtime = Runtime.make(Bar, {
      snapshot: open,
      mode: 'snapshot',
      answers,
    });
    const sent = runtime.root.children.menu!.send({ _tag: 'Closed' });
    return { sent, isOpen: runtime.root.model.isOpen };
  };
  expect(closedOn(false)).toEqual({ sent: 'refused', isOpen: true });
  expect(closedOn(true)).toEqual({ sent: 'handled', isOpen: false });
});
