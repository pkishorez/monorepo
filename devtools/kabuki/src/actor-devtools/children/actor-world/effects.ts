import { Effect, Schedule, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { WorldShape } from './shape.ts';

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
        RpcClientError: () => refused('The app did not answer.'),
      }),
    ),
});

export const hearFakes = (self: SelfOf<typeof WorldShape>) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.world(), (fakes) =>
      self.send({ _tag: 'Heard', fakes }),
    ),
  ).pipe(Effect.retry(Schedule.spaced('2 seconds')), Effect.ignore);
