import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';

export const evaluate = Command.make('evaluate', {
  args: Schema.Struct({ code: Schema.String }),
  run: ({ code }) =>
    Effect.flatMap(KabukiSession, (session) => session.evaluate({ code })).pipe(
      Effect.orElseSucceed(() => ({
        error: { message: 'The app did not answer.' },
      })),
      Effect.map((result) => ({ _tag: 'Answered' as const, result })),
    ),
});
