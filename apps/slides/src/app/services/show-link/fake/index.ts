import { Effect, Layer, PubSub, Stream } from 'effect';
import { ShowLink, type Signal } from '../contract/index.ts';

export const fakeShowLinkLayer = Layer.effect(ShowLink)(
  Effect.gen(function* () {
    const hub = yield* PubSub.unbounded<Signal>();
    return {
      send: (signal) => PubSub.publish(hub, signal).pipe(Effect.asVoid),
      heard: Stream.fromPubSub(hub),
    };
  }),
);
