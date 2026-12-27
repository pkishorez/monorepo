import { Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Page } from '@kestack/connect-cloud-ui';

const State = Schema.Struct({ reloads: Schema.Int });

export const page = Fake.make({
  name: 'page',
  state: State,
  initial: { reloads: 0 },
  controls: {},
  layer: (state) =>
    Layer.succeed(Page)({
      reload: SubscriptionRef.update(state, ({ reloads }) => ({
        reloads: reloads + 1,
      })),
    }),
});
