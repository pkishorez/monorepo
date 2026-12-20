import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { ScenesShape } from './shape.ts';
import { AGAIN } from '../../../server/rpc/contract/index.ts';

type Self = SelfOf<typeof ScenesShape>;

const AWAY = 'The app did not answer.';

const refused = (problem: string) =>
  Effect.succeed({ _tag: 'Refused' as const, problem });

export const play = Command.make('play', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(KabukiSession, (session) => session.play({ id })).pipe(
      Effect.map((report) => ({ _tag: 'Reported' as const, report })),
      Effect.catchTags({
        SceneRefused: ({ reason }) => refused(reason),
        RpcClientError: () => refused(AWAY),
      }),
    ),
});

export const listScenes = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) => session.scenes()).pipe(
    Effect.flatMap((scenes) => self.send({ _tag: 'Listed', scenes })),
    Effect.retry(AGAIN),
    Effect.ignore,
  );
