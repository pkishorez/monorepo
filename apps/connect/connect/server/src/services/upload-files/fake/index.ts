import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { UploadFiles } from '../contract/index.ts';
import { uploadFilesIn } from '../shared/index.ts';

const State = Schema.Struct({
  partsHeld: Schema.Boolean,
  secondsAPart: Schema.Finite,
  dropsNext: Schema.Boolean,
});

type State = typeof State.Type;

const press = (now: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (before) => ({ ...before, ...now })),
  );

export const uploadFiles = Fake.make({
  name: 'uploadFiles',
  state: State,
  initial: { partsHeld: false, secondsAPart: 0, dropsNext: false },
  controls: {
    HoldParts: press(
      { partsHeld: true },
      'Keeps every part of a file on its way, so an upload stands still.',
    ),
    LetPartsGo: press(
      { partsHeld: false },
      'Lets the parts that were held arrive.',
    ),
    SlowDown: Fake.control(
      State,
      Schema.Struct({ seconds: Schema.Finite }).annotate({
        description:
          'Makes each part of a file take that many seconds. 0 is at once.',
      }),
      ({ seconds }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          secondsAPart: seconds,
        })),
    ),
    DropNext: press(
      { dropsNext: true },
      'Loses the connection halfway the next part: half of it arrives.',
    ),
  },
  layer: (state) =>
    Layer.effect(UploadFiles)(
      Effect.map(UploadFiles, (files) => ({
        ...files,
        add: (part) =>
          Effect.gen(function* () {
            const { secondsAPart } = yield* Fake.until(
              state,
              ({ partsHeld }) => !partsHeld,
            );
            if (secondsAPart > 0) yield* Effect.sleep(secondsAPart * 1000);
            const isDropped = yield* SubscriptionRef.modify(state, (now) => [
              now.dropsNext,
              { ...now, dropsNext: false },
            ]);
            if (!isDropped) return yield* files.add(part);
            yield* files.add({
              ...part,
              data: part.data.subarray(0, Math.floor(part.data.length / 2)),
            });
            return yield* Effect.die(new Error('The connection was lost'));
          }),
      })),
    ).pipe(
      Layer.provide(
        uploadFilesIn(
          Effect.succeed(
            '/Users/ada/Library/Application Support/connect/uploads',
          ),
        ),
      ),
    ),
});
