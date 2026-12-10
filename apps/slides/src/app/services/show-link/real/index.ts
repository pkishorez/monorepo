import { Effect, Layer, Queue, Schema, Stream } from 'effect';
import { Signal } from '../../../logic/shared/index.ts';
import { ShowLink } from '../contract/index.ts';

const encode = Schema.encodeSync(Signal);
const decode = Schema.decodeUnknownOption(Signal);

export const showLinkLayer = (name = 'slides-show') =>
  Layer.sync(ShowLink)(() => {
    const outgoing = new BroadcastChannel(name);
    return {
      send: (signal) => Effect.sync(() => outgoing.postMessage(encode(signal))),
      heard: Stream.callback<Signal>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const incoming = new BroadcastChannel(name);
            incoming.onmessage = (event) => {
              const signal = decode(event.data);
              if (signal._tag === 'Some')
                Queue.offerUnsafe(queue, signal.value);
            };
            return incoming;
          }),
          (incoming) => Effect.sync(() => incoming.close()),
        ),
      ),
    };
  });
