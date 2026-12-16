import { Deferred, Effect, Layer, Stream } from 'effect';
import { Live, NotLive, type Running } from '../contract/index.js';

export const make = Effect.map(Deferred.make<Running>(), (running) =>
  Live.of({
    chats: Effect.flatMap(Deferred.await(running), (reached) => {
      const chats = reached.chats();
      return chats === undefined
        ? Effect.fail(new NotLive({ why: 'This Computer is not signed in' }))
        : Effect.succeed(chats);
    }),
    cli: Effect.flatMap(Deferred.await(running), (reached) => {
      const cli = reached.cli();
      return cli === undefined
        ? Effect.fail(new NotLive({ why: 'This Computer is not signed in' }))
        : Effect.succeed(cli);
    }),
    changes: Stream.unwrap(
      Effect.map(Deferred.await(running), ({ changes }) =>
        Stream.concat(Stream.make(undefined), changes),
      ),
    ),
    reach: (given) => Effect.asVoid(Deferred.succeed(running, given)),
  }),
);

export const layer = Layer.effect(Live, make);
