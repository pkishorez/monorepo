import { Effect } from 'effect';
import { connectServerTable } from '../../../db/index.ts';
import type { MemoryRecord } from '../contract/index.ts';
import { EVERY_ROW } from './every-row.ts';
import { SURE } from './sure.ts';

const { memories } = connectServerTable.entities;

const LIST = 'all';

export const readMemories = Effect.map(
  memories.query('primary', { pk: { list: LIST }, '>=': null }, EVERY_ROW),
  ({ items }) => items.map(({ value }) => value),
);

export const keepMemory = (memory: MemoryRecord) =>
  Effect.gen(function* () {
    const key = { list: LIST, memoryId: memory.memoryId } as const;
    const known = yield* memories.get(key);
    yield* known === null
      ? memories.insert(memory)
      : memories.getAndUpdate(key, memory);
  });

export const forgetMemory = (memoryId: string) =>
  memories.danger.hardDelete({ list: LIST, memoryId }, SURE);
