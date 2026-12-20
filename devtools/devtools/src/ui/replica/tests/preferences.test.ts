import 'fake-indexeddb/auto';
import { Effect, Layer, Option, Schema, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ChosenPreferences, Preferences, preference } from '../index.js';

const Options = preference(
  'options',
  Schema.Struct({
    hidden: Schema.Boolean,
    shown: Schema.Literals(['all', 'some']),
  }),
  { hidden: false, shown: 'some' },
);

const Tab = preference('tab', Schema.Literals(['one', 'two']), 'one');

const opened = (prefix: string) =>
  Preferences.layer.pipe(
    Layer.provideMerge(ReplicaIdb.layer({ prefix, multiTab: false })),
  );

const loaded = ChosenPreferences.effect.stream({}).pipe(
  Stream.filter((read) => read._tag !== 'Pending'),
  Stream.runHead,
  Effect.map(Option.getOrThrow),
);

const page = <A, E>(
  prefix: string,
  run: Effect.Effect<A, E, Layer.Success<ReturnType<typeof opened>>>,
) => Effect.runPromise(Effect.scoped(Effect.provide(run, opened(prefix))));

describe('preferences', () => {
  it('reads the default before anything is chosen, and while it loads', async () => {
    expect(Options.of({ _tag: 'Pending' })).toEqual({
      hidden: false,
      shown: 'some',
    });
    expect(Options.loaded({ _tag: 'Pending' })).toBe(false);
    const read = await page('empty', loaded);
    expect(Options.loaded(read)).toBe(true);
    expect(Options.of(read)).toEqual({ hidden: false, shown: 'some' });
  });

  it('keeps what was chosen across a reload, each preference apart', async () => {
    await page(
      'reload',
      Preferences.effect.upsert([
        Options.row({ hidden: true, shown: 'all' }),
        Tab.row('two'),
      ]),
    );
    const read = await page('reload', loaded);
    expect(Options.of(read)).toEqual({ hidden: true, shown: 'all' });
    expect(Tab.of(read)).toBe('two');
  });

  it('drops a stored value that no longer fits its Schema, and reads the default', async () => {
    await page(
      'stale',
      Preferences.effect.upsert([
        { name: 'options', value: { hidden: 'yes' } },
        Tab.row('two'),
      ]),
    );
    const read = await page('stale', loaded);
    expect(Options.of(read)).toEqual({ hidden: false, shown: 'some' });
    expect(Tab.of(read)).toBe('two');
  });
});
