import { Effect } from 'effect';
import {
  type Door,
  type mayCall,
  RESTART_PATH,
} from '@kestack/connect-cloud-contract/forward';
import { LIVE_PATH } from '@kestack/connect-cloud-contract/live';
import {
  type Computer,
  type Forwarder,
  isOn,
  nameOf,
  type Store,
  tooOldToReload,
} from '../services/index.js';
import {
  fromHub,
  principalOf,
  problem,
  signedOut,
  signInUnavailable,
  type WhoIs,
} from './answers.js';
import { tooOldToFollow } from './live.js';

const doorOf = (rest: string): Door =>
  rest.startsWith('/files/')
    ? 'files'
    : rest.startsWith('/ui/')
      ? 'ui'
      : rest === RESTART_PATH
        ? 'restart'
        : rest === LIVE_PATH
          ? 'live'
          : 'rpc';

export interface PluginCall {
  readonly user: string;
  readonly plugin: string;
  readonly computer: string;
  readonly rest: string;
}

export const forwardOver = (options: ForwardOptions) => {
  const { store, forwarder } = options;

  const placeOf = (user: string, plugin: string, id: string) =>
    Effect.gen(function* () {
      const computer = (yield* store.computers.list(user)).find(
        (each) => each.id === id,
      );
      if (computer === undefined) return null;
      const entry = (yield* store.plugins.list(user)).find(
        ({ name }) => name === plugin,
      );
      return entry === undefined || !isOn(entry, id) ? null : computer;
    });

  const toComputer = (
    request: Request,
    call: PluginCall,
  ): Effect.Effect<Response> =>
    Effect.gen(function* () {
      const { user, plugin, computer: id, rest } = call;
      const door = doorOf(rest);
      if (!options.mayCall({ _tag: 'You' }, { plugin, door, computer: id }))
        return problem(403, 'NotAllowed', `You may not call ${plugin} here.`);
      const computer: Computer | undefined = (yield* store.computers.list(
        user,
      )).find((each) => each.id === id);
      if (computer === undefined)
        return problem(404, 'ComputerNotFound', `You have no Computer ${id}.`);
      if ((yield* placeOf(user, plugin, id)) === null)
        return problem(
          404,
          'PluginNotOn',
          `${plugin} is not on ${nameOf(computer)}.`,
        );
      if (!forwarder.online(computer))
        return problem(
          503,
          'ComputerOffline',
          `${nameOf(computer)} is offline.`,
        );
      return yield* forwarder.forward(request, computer, plugin, rest).pipe(
        Effect.map((answer) =>
          answer.status !== 401
            ? answer
            : door === 'restart'
              ? problem(409, 'ComputerTooOld', tooOldToReload(computer))
              : door === 'live'
                ? tooOldToFollow(computer)
                : answer,
        ),
        Effect.catch(() =>
          Effect.succeed(
            problem(
              502,
              'ComputerUnreachable',
              `${nameOf(computer)} did not answer.`,
            ),
          ),
        ),
      );
    });

  const answer = async (
    request: Request,
    at: { readonly plugin: string; readonly computer: string; rest: string },
  ): Promise<Response> => {
    if (!fromHub(request))
      return problem(403, 'NotTheHub', 'Only the Hub may call a Computer.');
    const principal = await principalOf(request, options.whoIs);
    if (principal === undefined) return signInUnavailable();
    if (principal === null) return signedOut();
    return Effect.runPromise(
      toComputer(request, {
        user: principal.user.id,
        plugin: at.plugin,
        computer: at.computer,
        rest: at.rest.replace(/(.)\/+$/, '$1'),
      }),
    );
  };

  return { answer, toComputer, placeOf };
};

export interface ForwardOptions {
  readonly store: Pick<Store, 'computers' | 'plugins'>;
  readonly whoIs: WhoIs;
  readonly forwarder: Forwarder;
  readonly mayCall: typeof mayCall;
}

export type Forward = ReturnType<typeof forwardOver>;
