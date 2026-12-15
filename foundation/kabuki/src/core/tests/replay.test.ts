import { Effect, Option, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { Actor, Snapshot } from '../public.ts';
import type { Path } from '../public.ts';
import type { Entry } from '../types.ts';
import { line, logOf, scoped, tagOf } from './fixtures.ts';

const Counter = Actor.define('Counter', {
  model: Schema.Struct({ count: Schema.Number }),
  state: Schema.TaggedUnion({ Idle: {}, Busy: { since: Schema.Number } }),
  message: Schema.TaggedUnion({ Bumped: {}, Started: {}, Done: {} }),
}).build({
  init: () => ({ model: { count: 0 }, state: { _tag: 'Idle' } }),
  on: {
    Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }),
  },
  states: {
    Idle: {
      on: {
        Started: (_, { at }) => ({ state: { _tag: 'Busy', since: at } }),
      },
    },
    Busy: { on: { Done: () => ({ state: { _tag: 'Idle' } }) } },
  },
});

const timed = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

const START = Snapshot.init(Counter);

const ROOT = START.root.path;

const bumped = (at = 0): Entry => ({
  to: ROOT,
  message: { _tag: 'Bumped' },
  from: { kind: 'outside' },
  at,
});

describe('Replay from a Snapshot', () => {
  const left: Snapshot<typeof Counter> = {
    root: {
      ...START.root,
      _tag: 'Busy',
      model: { count: 42 },
      state: { _tag: 'Busy', since: 7 },
    },
    at: 7,
  };

  it('gives the Snapshot it starts from for no entries, and plays every entry after it', () => {
    expect(Snapshot.replay(Counter, left, [])).toBe(left);
    expect(Snapshot.replay(Counter, left, [bumped(9)])).toEqual({
      root: { ...left.root, model: { count: 43 } },
      at: 9,
    });
    expect(left.root.model).toEqual({ count: 42 });
  });

  it('is what a Runtime carries on from, with no entry for where it starts', () =>
    timed(
      Effect.gen(function* () {
        const first = yield* scoped(Counter);
        yield* TestClock.adjust('100 millis');
        first.root.send({ _tag: 'Bumped' });
        yield* TestClock.adjust('100 millis');
        first.root.send({ _tag: 'Started' });
        yield* TestClock.adjust('100 millis');
        first.root.send({ _tag: 'Bumped' });
        const snapshot = Snapshot.load(
          Counter,
          Snapshot.save(Counter, first.snapshot),
        );
        expect(snapshot.at).toBe(300);

        const app = yield* scoped(Counter, { snapshot });
        expect(app.snapshot).toBe(snapshot);
        expect(app.now()).toBe(300);
        expect(logOf(app).start).toBe(snapshot);
        expect(line(app)).toHaveLength(0);
        app.root.send({ _tag: 'Done' });
        expect(app.snapshot.root.state._tag).toBe('Idle');
        expect(line(app).map((e) => tagOf(e))).toEqual(['Done']);
        expect(line(app)[0]).toMatchObject({
          to: 'Counter',
          at: 300,
          from: { kind: 'outside' },
        });
        expect(Object.keys(line(app)[0]!).sort()).toEqual([
          'at',
          'from',
          'message',
          'to',
        ]);
        expect(Snapshot.replay(Counter, snapshot, line(app))).toEqual(
          app.snapshot,
        );
      }),
    ));

  it('drops a Message for no Instance: it never plays', () => {
    const after = Snapshot.replay(Counter, START, [
      {
        to: `${ROOT}/gone` as Path,
        message: { _tag: 'Whatever' },
        from: { kind: 'outside' },
        at: 0,
      },
    ]);
    expect(after.root).toBe(START.root);
  });
});

describe('a saved Snapshot', () => {
  const Note = Schema.Struct({
    at: Schema.DateFromString,
    text: Schema.OptionFromNullOr(Schema.String),
  });
  const Diary = Actor.define('Diary', {
    model: Schema.Struct({ notes: Schema.Array(Note) }),
    message: Schema.TaggedUnion({ Wrote: { note: Note } }),
  }).build({
    init: () => ({ model: { notes: [] } }),
    on: {
      Wrote: ({ note }, { model }) => ({
        model: { notes: [...model.notes, note] },
      }),
    },
  });

  it('holds its tree as each Schema encodes it, so a Date or an Option comes back through JSON', () => {
    const first = Snapshot.init(Diary);
    const snapshot: Snapshot<typeof Diary> = {
      root: {
        ...first.root,
        model: { notes: [{ at: new Date(7), text: Option.some('kept') }] },
      },
      at: 10,
    };
    const saved = JSON.parse(JSON.stringify(Snapshot.save(Diary, snapshot)));
    expect(saved.root.model).toEqual({
      notes: [{ at: new Date(7).toISOString(), text: 'kept' }],
    });
    expect(saved.at).toBe(10);
    const loaded = Snapshot.load(Diary, saved);
    expect(loaded).toEqual(snapshot);
    expect(JSON.parse(JSON.stringify(Snapshot.save(Diary, loaded)))).toEqual(
      saved,
    );
    expect(
      Snapshot.replay(Diary, loaded, [
        {
          to: loaded.root.path,
          message: {
            _tag: 'Wrote',
            note: { at: new Date(9), text: Option.none() },
          },
          from: { kind: 'outside' },
          at: 11,
        } as Entry,
      ]).root.model.notes,
    ).toEqual([
      { at: new Date(7), text: Option.some('kept') },
      { at: new Date(9), text: Option.none() },
    ]);
  });
});
