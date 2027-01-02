import { Clock, Effect } from 'effect';
import type { ShownFiles } from '../contract/index.ts';
import type { Found } from './find-file.ts';

const HOUR = 3_600_000;

const LASTS = 13 * HOUR;

const AT_ONCE = 8;

export const linksWith =
  (
    find: (chatId: string, of: string) => Effect.Effect<Found | null>,
    addressFor: (found: Found, until: number) => Effect.Effect<string>,
  ): ShownFiles['Service']['links'] =>
  (chatId, of) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const until = Math.floor((now + LASTS) / HOUR) * HOUR;
      return yield* Effect.forEach(
        of,
        (one) =>
          Effect.gen(function* () {
            const found = yield* find(chatId, one);
            if (found === null) return null;
            const { name, mediaType, bytes } = found.file;
            return {
              address: yield* addressFor(found, until),
              until,
              name,
              mediaType,
              bytes,
            };
          }),
        { concurrency: AT_ONCE },
      );
    });
