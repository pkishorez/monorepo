import { Schema } from 'effect';

export const Mark = Schema.TaggedUnion({
  Nothing: {},
  Playing: {
    at: Schema.Number,
    total: Schema.Number,
    done: Schema.Number,
    isPreparing: Schema.Boolean,
  },
  Ended: { isOk: Schema.Boolean },
});

export type Mark = typeof Mark.Type;
