import { Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Plugin,
  Replica,
  Transport,
  Transports,
} from '@kestack/connect-plugin/ui';
import { RemoveTodo, SetDone, TodoRows } from '../index.ts';

const ADA = [{ id: 'ada', name: 'Ada-MacBook', online: true }];

const computer = 'ada';

const before = { id: 'milk', title: 'Buy milk', done: false, createdAt: 1 };

const at = { computer, id: before.id };

const listOnceThen = (answer: unknown) => {
  let lists = 0;
  const transport = Layer.effect(
    Transport,
    Effect.map(Transport, (given) => ({
      ...given,
      call: () => Effect.succeed(answer as never),
      stream: () =>
        Stream.suspend(() => {
          lists += 1;
          return lists === 1
            ? Stream.concat(Stream.make([before] as never), Stream.never)
            : Stream.fail({
                _tag: 'HostRefused',
                why: 'the list is down',
              } as never);
        }),
    })),
  ).pipe(Layer.provide(Transports.fake({ computers: ADA })));
  return { transport, lists: () => lists };
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const keeps = (
  run: Effect.Effect<unknown, unknown, any>,
  answer: unknown,
  after: ReadonlyArray<unknown>,
) =>
  live(
    Effect.gen(function* () {
      const { transport, lists } = listOnceThen(answer);
      const context = yield* Layer.build(
        Plugin.layer({ transport, collections: [TodoRows] }),
      );
      const shown = yield* Effect.gen(function* () {
        const rows = (yield* TodoRows).at({ computer });
        const reading = rows.subscribeChanges(() => undefined, {
          includeInitialState: true,
        });
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => reading.unsubscribe()),
        );
        while (rows.size === 0) yield* Effect.sleep('1 millis');
        yield* run.pipe(Effect.timeout('2 seconds'));
        return rows.toArray.map(Replica.value);
      }).pipe(Effect.provideContext(context as never));
      expect(shown).toEqual(after);
      expect(lists()).toBe(1);
    }) as Effect.Effect<void, never, Scope.Scope>,
  );

describe('a change its Computer answered, with no new list', () => {
  it('stays, by SetDone', () =>
    keeps(
      SetDone.effect.run({ ...at, done: true }),
      { ...before, done: true },
      [{ ...before, done: true }],
    ));

  it('stays, by RemoveTodo', () =>
    keeps(RemoveTodo.effect.run(at), { removed: 'milk' }, []));
});
