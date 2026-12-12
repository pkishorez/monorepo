import { Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { outdatedOver } from './layer.ts';

export const NewBuildState = Schema.Struct({
  newer: Schema.Boolean,
});
export type NewBuildState = typeof NewBuildState.Type;

/**
 * The New build fake.
 *
 * Its Layer gives std-toolkit's `OnOutdated`.
 */
export const newBuild = Fake.make({
  name: 'newBuild',
  state: NewBuildState,
  initial: { newer: false },
  controls: {
    PutOutNewerBuild: Fake.control(
      NewBuildState,
      Schema.Struct({}).annotate({
        description: "A deploy puts out a build newer than the page's.",
      }),
      (_, state) => SubscriptionRef.set(state, { newer: true }),
    ),
  },
  layer: outdatedOver,
});
