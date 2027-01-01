import { Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Pointer } from '../contract/index.ts';

const State = Schema.Struct({ isTouch: Schema.Boolean });

const control = (description: string, isTouch: boolean) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.set(state, { isTouch }),
  );

export const pointer = Fake.make({
  name: 'pointer',
  state: State,
  initial: { isTouch: false },
  controls: {
    UseFinger: control('Uses a finger, as on a phone.', true),
    UseMouse: control('Uses a mouse, as on a computer.', false),
  },
  layer: (state) =>
    Layer.succeed(Pointer)({
      isTouch: SubscriptionRef.changes(state).pipe(
        Stream.map(({ isTouch }) => isTouch),
        Stream.changes,
      ),
    }),
});
