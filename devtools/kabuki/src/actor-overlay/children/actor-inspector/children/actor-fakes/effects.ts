import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import { AGAIN } from '../../../../../server/rpc/contract/index.ts';
import type { FakesShape } from './shape.ts';

type Self = SelfOf<typeof FakesShape>;

const AWAY = 'The app did not answer.';

export const play = Command.make('play', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(KabukiSession, (session) => session.play({ id })).pipe(
      Effect.map((report) => ({ _tag: 'Reported' as const, report })),
      Effect.catchTags({
        SceneRefused: ({ reason }) =>
          Effect.succeed({ _tag: 'NotPlayed' as const, problem: reason }),
        RpcClientError: () =>
          Effect.succeed({ _tag: 'NotPlayed' as const, problem: AWAY }),
      }),
    ),
});

export const control = Command.make('control', {
  args: Schema.Struct({
    fake: Schema.String,
    control: Schema.String,
    payload: Schema.Unknown,
  }),
  run: (asked) =>
    Effect.flatMap(KabukiSession, (session) => session.control(asked)).pipe(
      Effect.asVoid,
      Effect.catchTags({
        ControlRefused: ({ reason }) =>
          Effect.succeed({ _tag: 'NotRun' as const, problem: reason }),
        RpcClientError: () =>
          Effect.succeed({ _tag: 'NotRun' as const, problem: AWAY }),
      }),
    ),
});

export const listScenes = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) => session.scenes()).pipe(
    Effect.flatMap((scenes) => self.send({ _tag: 'Listed', scenes })),
    Effect.retry(AGAIN),
    Effect.ignore,
  );

export const hearFakes = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.world(), (fakes) =>
      self.send({ _tag: 'Heard', fakes }),
    ),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);
