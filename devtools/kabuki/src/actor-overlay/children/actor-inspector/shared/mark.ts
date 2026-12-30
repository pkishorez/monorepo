import { Schema } from 'effect';

export const Mark = Schema.TaggedUnion({
  Nothing: {},
  Playing: { at: Schema.Number, total: Schema.Number },
});

export type Mark = typeof Mark.Type;
