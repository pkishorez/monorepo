import { Effect, type Scope } from 'effect';
import { Memory } from '@kestack/std-toolkit/db/memory';
import type { Session } from '../../contract/index.ts';
import { type CodeTable, codeTable } from '../db/index.ts';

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

export const tableInMemory = () => Memory.bind(codeTable).layer;

export const withTable = <A, E>(
  test: Effect.Effect<A, E, Scope.Scope | CodeTable>,
) =>
  Effect.runPromise(
    test.pipe(Effect.provide(tableInMemory()), Effect.scoped) as Effect.Effect<
      A,
      E
    >,
  );
