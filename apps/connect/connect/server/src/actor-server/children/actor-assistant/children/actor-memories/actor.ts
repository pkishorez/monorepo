import type { InstanceOf } from '@kestack/kabuki/types';
import {
  keepRow,
  refusedFor,
  settled,
  toKeep,
} from '../../../../shared/index.ts';
import { keep, operations, recover } from './effects.ts';
import { MemoriesShape } from './shape.ts';
import type { Memory } from './shape.ts';
import { put, sameMemory } from './shared/index.ts';

type Model = InstanceOf<typeof MemoriesShape>['model'];

const asked = (model: Model, memoryId: string, change: Partial<Memory>) => {
  const before = model.memories.find((one) => one.memoryId === memoryId);
  if (before === undefined) return {};
  return {
    model: {
      ...keepRow(model, memoryId, before),
      memories: put(model.memories, { ...before, ...change }),
    },
  };
};

export const Memories = MemoriesShape.build({
  init: () => ({
    model: { memories: [], keeping: {}, refused: {}, turn: 0 },
    state: { _tag: 'Recovering' },
  }),
  operations,
  states: {
    Recovering: {
      on: {
        Recovered: ({ memories }) => ({
          model: { memories },
          state: { _tag: 'Ready' },
        }),
      },
      workers: { recover: { run: recover } },
    },
    Ready: {
      on: {
        RememberAsked: ({ memory }, { model }) =>
          sameMemory(model.memories, memory.text) === undefined
            ? {
                model: {
                  ...keepRow<Memory>(model, memory.memoryId, null),
                  memories: put(model.memories, memory),
                },
              }
            : {},
        ChangeAsked: ({ memoryId, text }, { model }) =>
          asked(model, memoryId, { text }),
        ForgetAsked: ({ memoryId, at }, { model }) =>
          asked(model, memoryId, { removedAt: at }),
        RestoreAsked: ({ memoryId }, { model }) =>
          asked(model, memoryId, { removedAt: null }),
        Kept: ({ memoryId, turn }, { model }) =>
          model.keeping[memoryId]?.turn === turn
            ? { model: { keeping: settled(model, memoryId) } }
            : {},
        NotKept: ({ memoryId, turn, why }, { model }) => {
          const keeping = model.keeping[memoryId];
          if (keeping?.turn !== turn) return {};
          return {
            model: {
              keeping: settled(model, memoryId),
              refused: refusedFor(model, memoryId, why),
              memories:
                keeping.before === null
                  ? model.memories.filter((one) => one.memoryId !== memoryId)
                  : put(model.memories, keeping.before),
            },
          };
        },
      },
      workers: {
        keep: { each: ({ model }) => toKeep(model), run: keep },
      },
    },
  },
});
