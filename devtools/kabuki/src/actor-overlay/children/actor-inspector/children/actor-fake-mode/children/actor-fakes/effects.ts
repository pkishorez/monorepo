import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { ControlAsked } from '../../../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../../../services/kabuki-session/contract/index.ts';

export const control = Command.make('control', {
  args: ControlAsked,
  run: (asked) => {
    const notRun = (why: string) =>
      Effect.succeed({
        _tag: 'NotRun' as const,
        refusal: { fake: asked.fake, why },
      });
    return Effect.flatMap(KabukiSession, (session) =>
      session.control(asked),
    ).pipe(
      Effect.asVoid,
      Effect.catchTags({
        ControlRefused: ({ reason }) => notRun(reason),
        RpcClientError: () => notRun('The app did not answer.'),
      }),
    );
  },
});
