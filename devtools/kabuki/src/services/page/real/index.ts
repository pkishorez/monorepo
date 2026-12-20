import { Effect, Layer, Schema } from 'effect';
import { Page } from '../contract/index.ts';
import type { Kept } from '../contract/index.ts';

const Stored = Schema.fromJsonString(
  Schema.Struct({
    size: Schema.Literals(['min', 'half', 'full']),
    tab: Schema.Literals(['scenes', 'world', 'inside', 'remote']),
  }),
);

export const keptUnder = (key: string): Kept | undefined => {
  try {
    return Schema.decodeUnknownSync(Stored)(localStorage.getItem(key));
  } catch {
    return undefined;
  }
};

export const pageWith = (storageKey: string | undefined) =>
  Layer.succeed(Page)({
    keep: (kept) =>
      storageKey === undefined
        ? Effect.void
        : Effect.ignore(
            Effect.try(() =>
              localStorage.setItem(storageKey, JSON.stringify(kept)),
            ),
          ),
  });
