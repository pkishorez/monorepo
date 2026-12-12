import { Effect } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import { mayCall } from '@kestack/connect-protocol/forward';
import {
  EVERY_PLUGIN,
  HUB_LIVE_PATH,
  LIVE_PATH,
} from '@kestack/connect-protocol/live';
import { isHubOnPhone } from '@kestack/connect-protocol/frame';
import { nameOf, problem, signedOut } from './answers.js';
import { type DoorComputer, forward, reachable } from './forward.js';

const COMPUTER = /^[A-Za-z0-9_-]{1,128}$/;

export const tooOldToFollow = (computer: DoorComputer) =>
  problem(
    409,
    'ComputerTooOld',
    `Update Connect on ${nameOf(computer)} to see it live.`,
  );

export const hubLiveOver =
  (options: {
    readonly computers: (
      userId: string,
    ) => Effect.Effect<ReadonlyArray<DoorComputer>>;
    readonly whoIs: (request: Request) => Promise<Principal | null>;
    readonly fetch: typeof globalThis.fetch;
    readonly now: () => number;
  }) =>
  async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    if (
      request.method !== 'POST' ||
      origin === null ||
      (origin !== url.origin && !isHubOnPhone(origin))
    )
      return problem(403, 'NotTheHub', 'Only the Hub may follow a Computer.');
    const id = url.pathname.slice(HUB_LIVE_PATH.length);
    if (
      !COMPUTER.test(id) ||
      !mayCall({ _tag: 'You' }, { plugin: EVERY_PLUGIN, door: 'live' })
    )
      return problem(404, 'ComputerNotFound', `You have no Computer ${id}.`);
    const principal = await options.whoIs(request).catch(() => undefined);
    if (principal === undefined)
      return problem(
        503,
        'SignInUnavailable',
        'The sign-in service did not answer.',
      );
    if (principal === null) return signedOut();
    return Effect.runPromise(
      Effect.gen(function* () {
        const computer = (yield* options.computers(principal.user.id)).find(
          (each) => each.id === id,
        );
        if (computer === undefined)
          return problem(
            404,
            'ComputerNotFound',
            `You have no Computer ${id}.`,
          );
        const at = options.now();
        if (computer.url === null || !reachable(computer, at))
          return problem(
            503,
            'ComputerOffline',
            `${nameOf(computer)} is offline.`,
          );
        const answer = yield* forward({
          fetch: options.fetch,
          request,
          computer: { ...computer, url: computer.url },
          plugin: EVERY_PLUGIN,
          rest: LIVE_PATH,
          at,
        });
        return answer.status === 401 ? tooOldToFollow(computer) : answer;
      }).pipe(
        Effect.catch(() =>
          Effect.succeed(
            problem(502, 'ComputerUnreachable', 'It did not answer.'),
          ),
        ),
      ),
    );
  };
