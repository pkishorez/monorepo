import { Effect, Stream } from 'effect';
import { Account } from '../../capabilities/account/contract/index.ts';
import type { Saved } from './saved.ts';

export const readSaved = {
  read: ({ set }: { readonly set: (saved: Saved) => Effect.Effect<void> }) =>
    Effect.flatMap(Account, ({ saved }) => Stream.runForEach(saved, set)),
};

export const retrySaved = Effect.flatMap(Account, ({ retry }) => retry);
