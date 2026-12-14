import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Command, Runtime, Snapshot } from '../public.ts';
import type { Path } from '../public.ts';
import { heard, run, scoped, settle } from './fixtures.ts';

const answer = Command.make('answer', {
  run: () => Effect.succeed({ _tag: 'Answered' as const }),
});

const Item = Actor.define('Item', {
  model: Schema.Struct({ count: Schema.Number, answered: Schema.Boolean }),
  message: Schema.TaggedUnion({ Bumped: {}, Asked: {}, Answered: {} }),
  operations: { count: { result: Schema.Number } },
}).build({
  init: () => ({ model: { count: 0, answered: false } }),
  on: {
    Bumped: (_, { model }) => ({ model: { ...model, count: model.count + 1 } }),
    Asked: () => ({ command: answer() }),
    Answered: (_, { model }) => ({ model: { ...model, answered: true } }),
  },
  operations: {
    count: (self) => Effect.map(self.get, ({ model }) => model.count),
  },
  workers: {
    alive: {
      run: (self) =>
        Effect.sync(() => heard.push(`start ${self.id}`)).pipe(
          Effect.andThen(
            Effect.addFinalizer(() =>
              Effect.sync(() => heard.push(`stop ${self.id}`)),
            ),
          ),
          Effect.andThen(Effect.never),
        ),
    },
  },
});

const Branch = Actor.define('Branch', {}).build({
  children: { rows: Actor.child(Item, { each: () => ['x', 'xy'] }) },
});

const Tree = Actor.define('Tree', {
  model: Schema.Struct({ ids: Schema.Array(Schema.String) }),
  state: Schema.TaggedUnion({ Open: {}, Shut: {} }),
  message: Schema.TaggedUnion({ Set: { ids: Schema.Array(Schema.String) } }),
}).build({
  init: () => ({
    model: { ids: ['x', 'xy', 'a b'] },
    state: { _tag: 'Open' },
  }),
  children: {
    a: Actor.child(Item, { each: ({ model }) => model.ids }),
    ab: Actor.child(Item, { each: ({ model }) => model.ids }),
    one: Actor.child(Item),
    branches: Actor.child(Branch, { each: () => ['p', 'q'] }),
  },
  on: { Set: ({ ids }, { model }) => ({ model: { ...model, ids } }) },
  states: { Open: { children: { inner: Actor.child(Item) } } },
});

const DEEP = 'Tree/branches[p]/rows[xy]';

const item = (text: string) => text as Path<typeof Item>;

const CASES: ReadonlyArray<readonly [string, string | undefined]> = [
  ['Tree', 'Tree'],
  ['Tree/a[x]', 'Tree/a[x]'],
  ['Tree/a[xy]', 'Tree/a[xy]'],
  ['Tree/ab[x]', 'Tree/ab[x]'],
  ['Tree/a[a%20b]', 'Tree/a[a%20b]'],
  ['Tree/one', 'Tree/one'],
  ['Tree/branches[q]', 'Tree/branches[q]'],
  ['Tree/Open:inner', 'Tree/Open:inner'],
  [DEEP, DEEP],
  ['Tre', undefined],
  ['TreeX', undefined],
  ['Tree/', undefined],
  ['Tree/a', undefined],
  ['Tree/a[x', undefined],
  ['Tree/a[x]#1', undefined],
  ['Tree/a[x]x', undefined],
  ['Tree/on', undefined],
  ['Tree/one#1', undefined],
  ['Tree/ones', undefined],
  [`${DEEP}/`, undefined],
  [`${DEEP}0`, undefined],
  ['Tree/a[z]', undefined],
  ['Tree/a[a b]', undefined],
  ['Tree/one[x]', undefined],
  ['Tree/Open:one', undefined],
  ['Tree/inner', undefined],
  ['Tree/Shut:inner', undefined],
  ['Other/one', undefined],
  ['Tree/constructor', undefined],
  ['Tree/a[x]/toString', undefined],
];

describe('finding an Instance by its Path', () => {
  it('finds exactly what the Path names, in the Snapshot and from outside', () =>
    run(
      Effect.gen(function* () {
        const snapshot = Snapshot.init(Tree);
        const running = yield* scoped(Tree);
        for (const [text, found] of CASES) {
          expect(Snapshot.at(snapshot, item(text))?.path, text).toBe(found);
          expect(running.at(item(text))?.path, text).toBe(found);
        }
        expect(Snapshot.at(snapshot, item('Tree/ab[x]'))).not.toBe(
          Snapshot.at(snapshot, item('Tree/a[x]')),
        );
      }),
    ));

  it('changes a Child in a list into a new list, every other Instance the same object', () => {
    const play = (snapshot: Snapshot<typeof Tree>, to: string) => {
      const runtime = Runtime.make(Tree, { snapshot, mode: 'snapshot' });
      runtime.apply({
        to: item(to),
        message: { _tag: 'Bumped' },
        from: { kind: 'outside' },
        at: 1,
      });
      return runtime.snapshot;
    };
    const first = Snapshot.init(Tree);
    const bumped = play(first, 'Tree/a[xy]');
    const [x, xy, ab] = first.root.children.a;
    const after = bumped.root.children.a;
    expect(after).not.toBe(first.root.children.a);
    expect(after[0]).toBe(x);
    expect(after[1]).not.toBe(xy);
    expect(after[1]!.model.count).toBe(1);
    expect(after[2]).toBe(ab);
    expect(bumped.root.children.ab).toBe(first.root.children.ab);
    expect(bumped.root.children.one).toBe(first.root.children.one);
    expect(play(bumped, 'Tree/a[xy]').root.children.a[1]!.model.count).toBe(2);

    const deep = play(first, DEEP);
    const [p, q] = first.root.children.branches;
    const [px, pxy] = p!.children.rows;
    const [p2, q2] = deep.root.children.branches;
    expect(deep.root.children.branches).not.toBe(first.root.children.branches);
    expect(q2).toBe(q);
    expect(p2!.children.rows).not.toBe(p!.children.rows);
    expect(p2!.children.rows[0]).toBe(px);
    expect(p2!.children.rows[1]).not.toBe(pxy);
    expect(deep.root.children.a).toBe(first.root.children.a);
  });

  it('runs a Command and answers an Operation deep in lists, at that Instance alone', () =>
    run(
      Effect.orDie(
        Effect.gen(function* () {
          const running = yield* scoped(Tree);
          const deep = running.at(item(DEEP))!;
          const near = running.at(item('Tree/branches[p]/rows[x]'))!;
          deep.send({ _tag: 'Bumped' });
          deep.send({ _tag: 'Asked' });
          yield* settle;
          expect(deep.model).toEqual({ count: 1, answered: true });
          expect(near.model).toEqual({ count: 0, answered: false });
          expect(yield* deep.operations.count()).toBe(1);
          expect(yield* near.operations.count()).toBe(0);
        }),
      ),
    ));
});

describe('the live tree following a list of Children', () => {
  it('starts what came, stops what went and keeps the rest, in order, as the keys are added, removed and moved', () =>
    run(
      Effect.orDie(
        Effect.gen(function* () {
          const running = yield* scoped(Tree);
          yield* settle;
          heard.length = 0;
          running.at(item('Tree/a[x]'))!.send({ _tag: 'Bumped' });
          yield* settle;
          expect(heard).toEqual([]);

          running.root.send({ _tag: 'Set', ids: ['a b', 'w', 'x'] });
          yield* settle;
          expect(heard).toEqual([
            'stop Tree/a[xy]',
            'stop Tree/ab[xy]',
            'start Tree/a[w]',
            'start Tree/ab[w]',
          ]);
          expect(running.root.children.a.map((item) => item.key)).toEqual([
            'a b',
            'w',
            'x',
          ]);
          const x = running.at(item('Tree/a[x]'))!;
          expect(x.model.count).toBe(1);
          x.send({ _tag: 'Bumped' });
          expect(yield* x.operations.count()).toBe(2);
          expect(running.at(item('Tree/a[xy]'))).toBeUndefined();

          heard.length = 0;
          running.root.send({ _tag: 'Set', ids: ['x', 'w', 'a b'] });
          running.root.send({ _tag: 'Set', ids: ['x', 'w', 'a b', 'xy'] });
          yield* settle;
          expect(heard).toEqual(['start Tree/a[xy]', 'start Tree/ab[xy]']);
          expect(running.at(item('Tree/a[xy]'))?.stopped).toBe(false);
          expect(yield* x.operations.count()).toBe(2);
        }),
      ),
    ));
});
