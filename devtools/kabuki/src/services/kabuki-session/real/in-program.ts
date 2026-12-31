import { Effect, Layer, Stream } from 'effect';
import type { Runtime } from '@kestack/kabuki';
import type { AnyActor } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import {
  ControlRefused,
  MoveRefused,
  SceneRefused,
} from '../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../contract/index.ts';
import type { LinkCalls } from '../contract/index.ts';
import { appCalls } from './app/calls.ts';
import { withoutFlows } from './fakes/flows.ts';

const reason = 'A program runs no FakeWorld';

export const programApp = <A extends AnyActor>(
  name: string,
  runtime: Runtime<A>,
): AppRuntime<A> => {
  const first = runtime.snapshot;
  const startOver = () => runtime.restore(first);
  return {
    name,
    runtime,
    seeking: null,
    failure: null,
    seek: () => {},
    toHead: () => {},
    draw: () => {},
    fork: (snapshot) => void runtime.restore(snapshot),
    startOver: () => void startOver(),
    reopen: (async () => {
      await startOver();
      return runtime;
    }) as AppRuntime<A>['reopen'],
    start: () => void runtime.start(),
    stop: () => void runtime.stop(),
    subscribe: (listener) => runtime.subscribe(() => listener()),
  };
};

export const inProgram = (
  app: AppRuntime,
  link: LinkCalls,
): Layer.Layer<KabukiSession> =>
  Layer.succeed(KabukiSession)({
    ...appCalls(app),

    mark: () => Stream.never,

    pick: () => Effect.succeed({ address: null }),

    world: () => Stream.succeed([]),

    moves: () => Stream.succeed([]),

    move: ({ id }) => Stream.fail(new MoveRefused({ id, at: null, reason })),

    control: ({ fake, control }) =>
      Effect.fail(new ControlRefused({ fake, control, reason })),

    scenes: () => Effect.succeed([]),

    play: ({ id }) => Effect.fail(new SceneRefused({ id, reason })),

    ...withoutFlows(reason),

    ...link,
  });
