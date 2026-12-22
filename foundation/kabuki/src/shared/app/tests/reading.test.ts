import { Schema } from 'effect';
import { expect, it } from 'vitest';
import { Actor, Runtime } from '../../../core/index.ts';
import { Reading } from '../index.ts';
import type { Held } from '../index.ts';

const Form = Actor.define('Form', {
  model: { text: Schema.String },
  state: { Open: {}, Closed: { at: Schema.Number } },
  message: { Typed: { text: Schema.String }, Shut: {} },
}).build({
  init: () => ({ model: { text: '' }, state: { _tag: 'Open' } }),
  on: {
    Typed: ({ text }) => ({ model: { text } }),
    Shut: () => ({ state: { _tag: 'Closed', at: 1 } }),
  },
});

const opened = () => {
  const { root } = Runtime.make(Form);
  return { root, reading: new Reading(root as unknown as Held) };
};

it('is stale once a field read has changed, and not for another', () => {
  const { root, reading } = opened();
  const { _tag } = reading.self({});
  expect(_tag).toBe('Open');
  root.send({ _tag: 'Typed', text: 'a' });
  expect(reading.stale).toBe(false);
  root.send({ _tag: 'Shut' });
  expect(reading.stale).toBe(true);
});

it('reads a field the same way each time, however its Instance changed', () => {
  const { root, reading } = opened();
  const self = reading.self({});
  const { model } = self;
  root.send({ _tag: 'Typed', text: 'a' });
  expect(self.model).toBe(model);
});

it('first read after drawing, gives a field as it is then, and follows it', () => {
  const { root, reading } = opened();
  const self = reading.self({});
  root.send({ _tag: 'Typed', text: 'a' });
  expect(self.model).toEqual({ text: 'a' });
  expect(reading.stale).toBe(false);
  root.send({ _tag: 'Typed', text: 'b' });
  expect(reading.stale).toBe(true);
});

it('spread, has every field, the renderer’s own with them', () => {
  const { root, reading } = opened();
  const own = { ref: undefined };
  expect({ ...reading.self({ root: own }) }).toMatchObject({
    _tag: 'Open',
    model: { text: '' },
    root: own,
  });
  root.send({ _tag: 'Typed', text: 'a' });
  expect(reading.stale).toBe(true);
});

it('gives one moment: a field first read late goes with the ones read before', () => {
  const { root, reading } = opened();
  const self = reading.self({});
  expect(self._tag).toBe('Open');
  root.send({ _tag: 'Typed', text: 'a' });
  root.send({ _tag: 'Shut' });
  expect(self.state).toEqual({ _tag: 'Open' });
  expect(reading.stale).toBe(true);
});

it('tracks additional fields without changing an earlier snapshot', () => {
  const { root, reading } = opened();
  const self = reading.self({});
  const { path, send } = self;
  send({ _tag: 'Typed', text: 'a' });
  expect(reading.stale).toBe(false);
  expect(self.path).toBe(path);
  expect(self.model).toEqual({ text: 'a' });
  expect(self._tag).toBe('Open');
  root.send({ _tag: 'Shut' });
  expect(reading.stale).toBe(true);
  expect(self.state).toEqual({ _tag: 'Open' });
});
