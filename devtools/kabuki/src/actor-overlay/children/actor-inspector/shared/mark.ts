import { Schema } from 'effect';

export const Mark = Schema.TaggedUnion({
  Nothing: {},
  Playing: {
    at: Schema.Number,
    total: Schema.Number,
    done: Schema.Number,
  },
});

export type Mark = typeof Mark.Type;
