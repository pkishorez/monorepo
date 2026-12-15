import { Effect } from 'effect';
import type { Command } from '@kestack/kabuki';
import { ReplicaStorage } from '../contract/index.js';
import type { ReplicaStorageError } from '../contract/index.js';
import { inspectOf } from './inspect.js';
import type { Inspect } from './inspect.js';
import { kabuki } from './kabuki.js';
import { directoryOf, groupPathOf } from './tables/index.js';
import type { Keys } from './tables/index.js';

type KeepArgs<P> = [P] extends [never]
  ? never
  : {} extends P
    ? [ids: ReadonlyArray<string>]
    : [keys: P, ids: ReadonlyArray<string>];

type ClearArgs<K> = {} extends K ? [] : [keys: K];

export interface Group<K extends Keys, P extends Keys> {
  readonly names: ReadonlyArray<string>;
  readonly path: (keys: K) => string;
  readonly child: <N extends string>(
    name: N,
  ) => Group<K & { readonly [Name in N]: string }, K>;
  readonly keep: (...args: KeepArgs<P>) => Command<void, ReplicaStorage>;
  readonly clear: (...args: ClearArgs<K>) => Command<void, ReplicaStorage>;
  readonly effect: {
    readonly keep: (
      ...args: KeepArgs<P>
    ) => Effect.Effect<void, ReplicaStorageError, ReplicaStorage>;
    readonly clear: (
      ...args: ClearArgs<K>
    ) => Effect.Effect<void, ReplicaStorageError, ReplicaStorage>;
  };
  readonly inspect: Inspect;
  readonly services: ReadonlyArray<typeof ReplicaStorage>;
}

const make = <K extends Keys, P extends Keys>(
  names: ReadonlyArray<string>,
): Group<K, P> => {
  const own = names.at(-1);
  const parentNames = names.slice(0, -1);
  const path = (keys: K) => groupPathOf(names, keys);

  const keep = (...args: ReadonlyArray<unknown>) =>
    Effect.gen(function* () {
      if (own === undefined) return;
      const storage = yield* ReplicaStorage;
      const parentKeys = (args.length === 2 ? args[0] : {}) as Keys;
      const ids = new Set(args.at(-1) as ReadonlyArray<string>);
      const parent = groupPathOf(parentNames, parentKeys);
      const under = parent === '' ? own : `${parent}/${own}`;
      const stored = yield* storage.list(under);
      const live = directoryOf(storage)
        .under(under)
        .map((table) => table.path);
      const found = new Set<string>();
      for (const at of [...stored, ...live]) {
        const rest = at.slice(under.length + 1).split('/');
        if (rest.length > 1 && rest[0] !== undefined)
          found.add(decodeURIComponent(rest[0]));
      }
      for (const id of found)
        if (!ids.has(id))
          yield* directoryOf(storage).clear(
            `${under}/${encodeURIComponent(id)}`,
          );
    });

  const clear = (...args: ReadonlyArray<unknown>) =>
    Effect.gen(function* () {
      const storage = yield* ReplicaStorage;
      yield* directoryOf(storage).clear(path((args[0] ?? {}) as K));
    });

  const label = own ?? 'root';
  const keepCommand = kabuki.command(
    `${label}.keep`,
    (args: ReadonlyArray<unknown>) => keep(...args),
  );
  const clearCommand = kabuki.command(
    `${label}.clear`,
    (args: ReadonlyArray<unknown>) => clear(...args),
  );

  return {
    names,
    path,
    child: <N extends string>(name: N) =>
      make<K & { readonly [Name in N]: string }, K>([...names, name]),
    keep: ((...args: ReadonlyArray<unknown>) => keepCommand(args)) as never,
    clear: ((...args: ReadonlyArray<unknown>) => clearCommand(args)) as never,
    effect: { keep: keep as never, clear: clear as never },
    inspect: inspectOf(names),
    services: [ReplicaStorage],
  };
};

export const root = (): Group<{}, never> => make<{}, never>([]);
