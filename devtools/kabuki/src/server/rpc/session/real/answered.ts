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
      moves: () => Stream.orDie(session.moves()),
      move: (asked) =>
        session.move(asked).pipe(Stream.catchTag('RpcClientError', Stream.die)),
      control: (asked) =>
        session
          .control(asked)
          .pipe(Effect.catchTag('RpcClientError', Effect.die)),
      startOver: () => Effect.orDie(session.startOver()),
      link: () => Stream.orDie(session.link()),
      scenes: () =>
        session.scenes().pipe(Effect.catchTag('RpcClientError', Effect.die)),
      play: (asked) =>
        session.play(asked).pipe(Effect.catchTag('RpcClientError', Effect.die)),
      flows: () => Effect.orDie(session.flows()),
      playFlow: (asked) =>
        session
          .playFlow(asked)
          .pipe(Stream.catchTag('RpcClientError', Stream.die)),
      setFlowSpeed: (asked) => Effect.orDie(session.setFlowSpeed(asked)),
      evaluate: (asked) => Effect.orDie(session.evaluate(asked)),
      takeOver: () => Effect.orDie(session.takeOver()),
      rename: (asked) => Effect.orDie(session.rename(asked)),
      retry: () => Effect.orDie(session.retry()),
      dialAt: (asked) => Effect.orDie(session.dialAt(asked)),
      pick: () => Effect.orDie(session.pick()),
    };
  }),
);
