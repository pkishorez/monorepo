import { type Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from './fake.ts';

/** The New build fake's state: whether a build newer than the page's is out. */
export const NewBuildState = Schema.Struct({
  newer: Schema.Boolean,
});
export type NewBuildState = typeof NewBuildState.Type;

const PutOutNewerBuild = {
  payload: Schema.Struct({}).annotate({
    description: "A deploy puts out a build newer than the page's.",
  }),
  run: (_: {}, state: SubscriptionRef.SubscriptionRef<NewBuildState>) =>
    SubscriptionRef.set(state, { newer: true }),
};

/**
 * The New build fake, a Fake for `FakeWorld.make`, over the Layer that tells
 * the app.
 *
 * Its state starts with no newer build, and `PutOutNewerBuild` puts one out.
 * Web Platform gives it std-toolkit's `OnOutdated`.
 */
export const newBuildFake = <Out, E, R>(
  layer: (
    state: SubscriptionRef.SubscriptionRef<NewBuildState>,
  ) => Layer.Layer<Out, E, R>,
) =>
  Fake.make({
    name: 'newBuild',
    state: NewBuildState,
    initial: { newer: false },
    controls: { PutOutNewerBuild },
    layer,
  });
