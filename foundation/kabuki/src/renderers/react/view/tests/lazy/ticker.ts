import { Schema } from 'effect';
import { Actor } from '../../../../../core/index.ts';

export const Ticker = Actor.define('Ticker', {
  model: Schema.Struct({ count: Schema.Number }),
  message: Schema.TaggedUnion({ Ticked: {} }),
}).build({
  init: () => ({ model: { count: 0 } }),
  on: { Ticked: (_, { model }) => ({ model: { count: model.count + 1 } }) },
});
