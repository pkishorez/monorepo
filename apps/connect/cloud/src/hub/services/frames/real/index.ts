import { Effect, Layer, Option, Queue, Schema, Stream } from 'effect';
import { FrameSaid } from '@kestack/connect-protocol/frame';
import { type FrameAt, Frames, type Heard } from '../contract/index.ts';
import { frameAt, isFrom, post } from './elements.ts';
import { giveSpace } from './space.ts';

const WAITING_MAX = 256;

const saidOf = Schema.decodeUnknownOption(FrameSaid);

const heardOf = (event: MessageEvent): ReadonlyArray<Heard> => {
  const said = saidOf(event.data);
  return Option.isNone(said) || said.value._tag === 'FrameInsetsAsked'
    ? []
    : [said.value];
};

const messages = Stream.callback<MessageEvent>(
  (queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const heard = (event: MessageEvent) => {
          Queue.offerUnsafe(queue, event);
        };
        addEventListener('message', heard);
        return heard;
      }),
      (heard) => Effect.sync(() => removeEventListener('message', heard)),
    ),
  { bufferSize: WAITING_MAX, strategy: 'sliding' },
);

const fromFrame = (at: FrameAt) => (event: MessageEvent) => {
  const frame = frameAt(at);
  return frame !== null && isFrom(event, frame);
};

export const framesLayer = Layer.effect(
  Frames,
  Effect.gen(function* () {
    if (typeof document !== 'undefined')
      yield* Effect.acquireRelease(Effect.sync(giveSpace), (stop) =>
        Effect.sync(stop),
      );
    return Frames.of({
      heard: (at) =>
        typeof document === 'undefined'
          ? Stream.never
          : messages.pipe(
              Stream.filter(fromFrame(at)),
              Stream.flatMap((event) => Stream.fromIterable(heardOf(event))),
            ),
      tell: (at, told) =>
        Effect.sync(() => {
          const frame = frameAt(at);
          if (frame !== null) post(frame, told);
        }),
    });
  }),
);
