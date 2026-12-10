import { Effect, Layer } from 'effect';
import { Memory, type Remembered } from '../contract/index.ts';

export const fakeMemoryLayer = Layer.sync(Memory)(() => {
  const kept = new Map<string, Remembered>();
  return {
    recall: (show) => Effect.sync(() => kept.get(show) ?? null),
    keep: (show, remembered) =>
      Effect.sync(() => void kept.set(show, remembered)),
  };
});
