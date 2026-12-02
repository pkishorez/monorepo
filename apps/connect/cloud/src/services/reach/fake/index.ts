import {
  Effect,
  Exit,
  Layer,
  Option,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Reach } from '../contract/index.ts';
import { FakeComputers } from './computers.ts';
import {
  type Runner,
  type RunnerOptions,
  runner,
  runningOf,
} from './runner.ts';

export { computers } from './computers.ts';

export const reachInTab = (options: RunnerOptions) =>
  Layer.effect(
    Reach,
    Effect.gen(function* () {
      yield* Effect.logDebug('kestack-fake: every computer runs in this tab');
      const scope = yield* Effect.scope;
      const runners = yield* SubscriptionRef.make<ReadonlyMap<string, Runner>>(
        new Map(),
      );
      const held = new Map<string, Scope.Closeable>();
      const { changes } = yield* FakeComputers;
      yield* Effect.forkScoped(
        Stream.runForEach(changes, (now) =>
          Effect.gen(function* () {
            const ids = new Set(
              now.filter(({ off }) => off !== true).map(({ id }) => id),
            );
            for (const [id, own] of Array.from(held)) {
              if (ids.has(id)) continue;
              held.delete(id);
              yield* Scope.close(own, Exit.void);
              yield* SubscriptionRef.update(runners, (was) => {
                const next = new Map(was);
                next.delete(id);
                return next;
              });
            }
            for (const computer of now) {
              if (held.has(computer.id) || computer.off === true) continue;
              const own = yield* Scope.fork(scope);
              const made = yield* runner(computer, options).pipe(
                Scope.provide(own),
              );
              held.set(computer.id, own);
              yield* SubscriptionRef.update(runners, (was) =>
                new Map(was).set(computer.id, made),
              );
            }
          }),
        ),
      );
      const runnerOf = (id: string) =>
        SubscriptionRef.changes(runners).pipe(
          Stream.map((now) => now.get(id)),
          Stream.filter((found): found is Runner => found !== undefined),
          Stream.runHead,
          Effect.flatMap((found) =>
            Option.isSome(found) ? Effect.succeed(found.value) : Effect.never,
          ),
        );
      return Reach.of({
        computer: (target) =>
          Layer.unwrap(
            Effect.map(runnerOf(target.id), ({ computer }) => computer),
          ),
        plugin: (target, at) =>
          Layer.unwrap(
            Effect.gen(function* () {
              const found = yield* runnerOf(target.id);
              return (yield* runningOf(found, at)).protocol;
            }),
          ),
      });
    }),
  );

export type { FakeCloud, FakeCustom, RunnerOptions } from './runner.ts';
