import { Effect } from 'effect';
import { RESTART_PATH } from '@kestack/connect-protocol/forward';
import { type DoorComputer, reachable, send } from './forward.js';

const nameOf = (computer: DoorComputer) =>
  computer.displayName ?? computer.name;

export const tooOldLine = (computer: DoorComputer) =>
  `Update Connect on ${nameOf(computer)} to reload from here.`;

export const restartOver =
  (options: {
    readonly fetch: typeof globalThis.fetch;
    readonly now: () => number;
  }) =>
  (computer: DoorComputer, plugin: string): Effect.Effect<void, string> => {
    const at = options.now();
    const { url } = computer;
    if (url === null || !reachable(computer, at))
      return Effect.fail(`${nameOf(computer)} is offline.`);
    return send({
      fetch: options.fetch,
      computer: { ...computer, url },
      plugin,
      at,
      sent: {
        method: 'POST',
        rest: RESTART_PATH,
        headers: new Headers(),
        body: null,
      },
    }).pipe(
      Effect.mapError(() => `${nameOf(computer)} did not answer.`),
      Effect.flatMap(({ ok, status }) =>
        ok
          ? Effect.void
          : Effect.fail(
              status === 401
                ? tooOldLine(computer)
                : `${nameOf(computer)} could not reload it (${status}).`,
            ),
      ),
    );
  };
