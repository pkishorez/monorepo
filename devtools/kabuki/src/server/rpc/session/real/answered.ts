import { Effect, Stream } from 'effect';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import { KabukiSessionRpcs } from '../contract/index.ts';

export const answered = KabukiSessionRpcs.toLayer(
  Effect.gen(function* () {
    const session = yield* KabukiSession;
    return {
      history: (asked) => Stream.orDie(session.history(asked)),
      step: (asked) =>
        session.step(asked).pipe(Effect.catchTag('RpcClientError', Effect.die)),
      look: (asked) =>
        session.look(asked).pipe(Effect.catchTag('RpcClientError', Effect.die)),
      outline: () => Stream.orDie(session.outline()),
      actions: (asked) => Stream.orDie(session.actions(asked)),
      mark: (asked) => Stream.orDie(session.mark(asked)),
      send: (asked) =>
        session.send(asked).pipe(Effect.catchTag('RpcClientError', Effect.die)),
      world: () => Stream.orDie(session.world()),
      control: (asked) =>
        session
          .control(asked)
          .pipe(Effect.catchTag('RpcClientError', Effect.die)),
      startOver: () => Effect.orDie(session.startOver()),
      link: () => Stream.orDie(session.link()),
      stories: () =>
        session.stories().pipe(Effect.catchTag('RpcClientError', Effect.die)),
      play: (asked) =>
        session.play(asked).pipe(Effect.catchTag('RpcClientError', Effect.die)),
    };
  }),
);
