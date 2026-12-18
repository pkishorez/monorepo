import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';

const refused = (problem: string) =>
  Effect.succeed({ _tag: 'Refused' as const, problem });

export const send = Command.make('send', {
  args: Schema.Struct({ to: Schema.String, message: Schema.Unknown }),
  run: (asked) =>
    Effect.flatMap(KabukiSession, (session) => session.send(asked)).pipe(
      Effect.flatMap((sent) =>
        sent === 'refused'
          ? refused('The app is stopped, so it took nothing.')
          : Effect.void,
      ),
      Effect.catchTags({
        InstanceNotFound: () => refused('It is gone.'),
        MessageRefused: ({ reason }) => refused(reason),
        Previewing: () =>
          refused('The app is showing an earlier step. Go back to now first.'),
        RpcClientError: () => refused('The app did not answer.'),
      }),
    ),
});
