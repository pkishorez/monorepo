import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';

export const play = Command.make('play', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(KabukiSession, (session) => session.play({ id })).pipe(
      Effect.matchEffect({
        onSuccess: (report) =>
          Effect.succeed({ _tag: 'Reported' as const, report }),
        onFailure: (error) =>
          Effect.succeed({
            _tag: 'Refused' as const,
            id,
            reason:
              error._tag === 'StoryRefused'
                ? error.reason
                : 'The Kabuki Session did not answer',
          }),
      }),
    ),
});
