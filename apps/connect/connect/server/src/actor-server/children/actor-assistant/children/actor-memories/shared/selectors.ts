import type { MemorySeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { MemoriesShape, Memory } from '../shape.ts';

type Model = InstanceOf<typeof MemoriesShape>['model'];

export const put = (
  memories: ReadonlyArray<Memory>,
  memory: Memory,
): ReadonlyArray<Memory> =>
  memories.some(({ memoryId }) => memoryId === memory.memoryId)
    ? memories.map((one) => (one.memoryId === memory.memoryId ? memory : one))
    : [...memories, memory];

export const liveMemories = (memories: ReadonlyArray<Memory>) =>
  memories.filter(({ removedAt }) => removedAt === null);

export const sameMemory = (memories: ReadonlyArray<Memory>, text: string) =>
  liveMemories(memories).find((one) => one.text === text);

export const seenMemory = ({ memoryId, text }: Memory): MemorySeen => ({
  memoryId,
  text,
});

const keptMemories = ({ memories, keeping }: Model) =>
  memories.flatMap((memory) => {
    const kept = keeping[memory.memoryId];
    return (kept === undefined ? memory : kept.before) ?? [];
  });

export const seenMemories = (model: Model) =>
  liveMemories(keptMemories(model))
    .toSorted((one, other) => other.addedAt - one.addedAt)
    .map(seenMemory);
