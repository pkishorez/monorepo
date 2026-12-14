import { Duration, Effect } from 'effect';
import { EVERY_PLUGIN, REPORT_PATH } from '@kestack/connect-protocol/live';
import { type DoorComputer, reachable, send } from './forward.js';

const NUDGE_WITHIN = Duration.seconds(2);

export const nudgeOver =
  (options: {
    readonly fetch: typeof globalThis.fetch;
    readonly now: () => number;
  }) =>
  (computers: ReadonlyArray<DoorComputer>): Effect.Effect<void> =>
    Effect.suspend(() => {
      const at = options.now();
      return Effect.forEach(
        computers.filter((computer) => reachable(computer, at)),
        (computer) =>
          send({
            fetch: options.fetch,
            computer: { ...computer, url: computer.url! },
            plugin: EVERY_PLUGIN,
            at,
            sent: {
              method: 'POST',
              rest: REPORT_PATH,
              headers: new Headers(),
              body: null,
            },
          }).pipe(Effect.timeout(NUDGE_WITHIN), Effect.ignore),
        { concurrency: 'unbounded', discard: true },
      );
    });
