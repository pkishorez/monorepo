import { Effect } from 'effect';
import { mayCall, isComputerId } from '@kestack/connect-cloud-contract/forward';
import {
  EVERY_PLUGIN,
  HUB_LIVE_PATH,
  LIVE_PATH,
} from '@kestack/connect-cloud-contract/live';
import {
  type Forwarder,
  nameOf,
  type Store,
  type TunnelComputer,
} from '../services/index.js';
import {
  isTheHub,
  principalOf,
  problem,
  signedOut,
  signInUnavailable,
  type WhoIs,
} from './answers.js';

export const tooOldToFollow = (computer: TunnelComputer) =>
  problem(
    409,
    'ComputerTooOld',
    `Update Connect on ${nameOf(computer)} to see it live.`,
  );

export const liveOver =
  (options: {
    readonly store: Pick<Store, 'computers'>;
    readonly whoIs: WhoIs;
    readonly forwarder: Forwarder;
  }) =>
  async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    if (
      request.method !== 'POST' ||
      origin === null ||
      !isTheHub(origin, request)
    )
      return problem(403, 'NotTheHub', 'Only the Hub may follow a Computer.');
    const id = url.pathname.replace(/\/+$/, '').slice(HUB_LIVE_PATH.length);
    if (
      !isComputerId(id) ||
      !mayCall({ _tag: 'You' }, { plugin: EVERY_PLUGIN, door: 'live' })
    )
      return problem(404, 'ComputerNotFound', `You have no Computer ${id}.`);
    const principal = await principalOf(request, options.whoIs);
    if (principal === undefined) return signInUnavailable();
    if (principal === null) return signedOut();
    return Effect.runPromise(
      Effect.gen(function* () {
        const computer = (yield* options.store.computers.list(
          principal.user.id,
        )).find((each) => each.id === id);
        if (computer === undefined)
          return problem(
            404,
            'ComputerNotFound',
            `You have no Computer ${id}.`,
          );
        if (!options.forwarder.online(computer))
          return problem(
            503,
            'ComputerOffline',
            `${nameOf(computer)} is offline.`,
          );
        const answer = yield* options.forwarder.forward(
          request,
          computer,
          EVERY_PLUGIN,
          LIVE_PATH,
        );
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
