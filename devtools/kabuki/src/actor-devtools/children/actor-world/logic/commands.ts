import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';

const AWAY = 'The app did not answer.';

const refused = (problem: string) =>
  Effect.succeed({ _tag: 'Refused' as const, problem });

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
        ControlRefused: ({ reason }) => refused(reason),
        RpcClientError: () => refused(AWAY),
      }),
    ),
});

export const play = Command.make('play', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(KabukiSession, (session) => session.play({ id })).pipe(
      Effect.map((report) => ({ _tag: 'Reported' as const, report })),
      Effect.catchTags({
        StoryRefused: ({ reason }) => refused(reason),
        RpcClientError: () => refused(AWAY),
      }),
    ),
});

export const startOver = Command.make('startOver', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(KabukiSession, (session) => session.startOver()).pipe(
      Effect.catch(() => refused(AWAY)),
    ),
});
