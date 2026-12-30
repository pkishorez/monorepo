import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { AGAIN } from '../../../../../../../server/rpc/contract/index.ts';
import { KabukiSession } from '../../../../../../../services/kabuki-session/contract/index.ts';
import type { PlayShape } from './shape.ts';

type Self = SelfOf<typeof PlayShape>;

const AWAY = 'The app did not answer.';

export const hearMoves = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.moves(), (moves) =>
      self.send({ _tag: 'HeardMoves', moves }),
    ),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);

export const listScenes = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) => session.scenes()).pipe(
    Effect.flatMap((scenes) => self.send({ _tag: 'Listed', scenes })),
    Effect.retry(AGAIN),
    Effect.ignore,
  );

export const playMove = (self: Self) => {
  const failed = (why: string) => self.send({ _tag: 'MoveFailed', why });
  return Effect.gen(function* () {
    const { state, props } = yield* self.get;
    if (state._tag !== 'Moving') return;
    const session = yield* KabukiSession;
    yield* Stream.runForEach(
      session.move({ id: state.move.id, speed: props.speed }),
      (progress) => self.send({ _tag: 'MoveStepped', progress }),
    );
    yield* self.send({ _tag: 'MoveDone' });
  }).pipe(
    Effect.catchTags({
      MoveRefused: ({ reason }) => failed(reason),
      RpcClientError: () => failed(AWAY),
    }),
    Effect.catchDefect(() => failed(AWAY)),
  );
};

export const goTo = Command.make('goTo', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) => {
    const went = (why: string | null) => ({ _tag: 'Went' as const, id, why });
    return Effect.flatMap(KabukiSession, (session) =>
      session.play({ id }),
    ).pipe(
      Effect.map(({ failure }) => went(failure?.reason ?? null)),
      Effect.catchTags({
        SceneRefused: ({ reason }) => Effect.succeed(went(reason)),
        RpcClientError: () => Effect.succeed(went(AWAY)),
      }),
      Effect.catchDefect(() => Effect.succeed(went(AWAY))),
    );
  },
});
