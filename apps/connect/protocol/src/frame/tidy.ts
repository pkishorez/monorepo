import { Schema } from 'effect';

export const TIDY_PATH = '/connect/tidy';

export const Tidy = Schema.Union([
  Schema.TaggedStruct('Accounts', { keep: Schema.Array(Schema.String) }),
  Schema.TaggedStruct('Computers', {
    account: Schema.String,
    keep: Schema.Array(Schema.String),
  }),
]);
export type Tidy = typeof Tidy.Type;

export const TidyAnswer = Schema.Union([
  Schema.TaggedStruct('TidyReady', {}),
  Schema.TaggedStruct('Tidied', {}),
  Schema.TaggedStruct('TidyFailed', { why: Schema.String }),
]);
export type TidyAnswer = typeof TidyAnswer.Type;
