import { Effect, Layer, Schema } from 'effect';
import { Kept } from '../../../actor-overlay/shared/index.ts';
import { Page } from '../contract/index.ts';

const Stored = Schema.fromJsonString(Kept);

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
