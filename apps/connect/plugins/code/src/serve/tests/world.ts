import { Context, Effect, Layer, type Scope, Stream } from 'effect';
import { PluginHost } from '@kestack/connect/plugin';
import { Memory } from '@kestack/std-toolkit/db/memory';
import type { Session } from '../../plugin.ts';
import { openStore, type Store } from '../store/index.ts';

export const sessionOf = (
  id: string,
  over: Partial<Session> = {},
): Session => ({
  id,
  project: 'p1',
  folder: '/home/ada/app',
  branch: 'main',
  harness: 'claude',
  native: `native-${id}`,
  model: 'default',
  effort: null,
  permission: 'auto',
  title: id,
  state: 'idle',
  needsYou: false,
  forkedFrom: null,
  settledAt: null,
  createdAt: 1,
  activeAt: 1,
  ...over,
});

export const memoryHost = Layer.effect(
  PluginHost,
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const tables = new Map<string, Context.Context<never>>();
    return PluginHost.of({
      table: (source) =>
        Effect.suspend(() => {
          const known = tables.get(source.logicalName);
          if (known !== undefined) return Effect.succeed(known as never);
          return Effect.tap(
            Layer.buildWithScope(Memory.make(source).layer, scope),
            (built) =>
              Effect.sync(() => tables.set(source.logicalName, built as never)),
          );
        }),
      starting: () => Effect.void,
      directory: Stream.never,
      assets: { ref: (file) => file, list: Effect.succeed([]) },
    });
  }),
);

export const withStore = <A, E>(
  test: (store: Store) => Effect.Effect<A, E, Scope.Scope>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      return yield* test(yield* openStore);
    }).pipe(Effect.provide(memoryHost), Effect.scoped) as Effect.Effect<A, E>,
  );
