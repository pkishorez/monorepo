import { Effect, Redacted, Schema } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Plugin as Server } from '../server/index.ts';
import { Action } from '../define/index.ts';
import { Card, Transport } from '../ui/index.ts';

const addNote = Action.mutation('add_note', {
  about: 'Adds a note.',
  input: { text: Schema.String },
  output: Schema.String,
  risk: 'warning',
});

const getNote = Action.query('get_note', {
  about: 'Reads a note.',
  output: Schema.String,
});

const forgetAll = Action.mutation('forget_all', {
  about: 'Forgets every note.',
  output: Schema.Number,
  risk: 'danger',
});

describe('a Card', () => {
  it('shows a mutation with its risk, and may load what it needs first', async () => {
    const plain = Card.for(forgetAll, { render: () => 'Forget every note' });
    expect([plain.action, plain.risk, plain.load]).toEqual([
      'forget_all',
      'danger',
      undefined,
    ]);
    const loaded = Card.for(addNote, {
      load: ({ text }, { computer }) => Effect.succeed(`${computer}:${text}`),
      render: ({ input, data }) => `${input.text} ${data}`,
    });
    expect(
      await Effect.runPromise(
        Effect.provideService(
          loaded.load!({ text: 'milk' }, { computer: 'c1' }),
          Transport,
          {} as never,
        ),
      ),
    ).toBe('c1:milk');
  });

  it('is never for a query', () => {
    expect(() => Card.for(getNote, { render: () => null })).toThrow(
      'get_note is a query',
    );
  });
});

describe('Plugin.key', () => {
  afterEach(() => {
    delete process.env['CONNECT_KEY_OPENROUTER'];
  });

  it('reads a Key the CLI gave the Plugin as CONNECT_KEY_<NAME>, redacted', async () => {
    process.env['CONNECT_KEY_OPENROUTER'] = 'sk-or-1';
    const key = await Effect.runPromise(Server.key('openrouter'));
    expect(Redacted.value(key)).toBe('sk-or-1');
  });

  it('fails with KeyMissing when the Plugin was not given it', async () => {
    const missing = await Effect.runPromise(Effect.flip(Server.key('gemini')));
    expect(missing._tag).toBe('KeyMissing');
    expect(missing.name).toBe('gemini');
  });
});
