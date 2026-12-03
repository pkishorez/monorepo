import { Effect, Layer, type Scope } from 'effect';
import { Memory } from '@kestack/std-toolkit/db/memory';
import type { Session } from '../../plugin.ts';
import { codeTable } from '../db/index.ts';
import { Store, type StoreService } from '../services/store/contract/index.ts';
import { StoreReal } from '../services/store/real/index.ts';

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

export const withStore = <A, E>(
  test: (store: StoreService) => Effect.Effect<A, E, Scope.Scope>,
) =>
  Effect.runPromise(
    Effect.flatMap(Store, test).pipe(
      Effect.provide(
        StoreReal.pipe(Layer.provide(Memory.bind(codeTable).layer)),
      ),
      Effect.scoped,
    ) as Effect.Effect<A, E>,
  );
