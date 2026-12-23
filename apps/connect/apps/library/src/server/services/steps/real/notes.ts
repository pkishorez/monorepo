import { Schema } from 'effect';
import { Notes, Summary } from '../../../rpc/library/contract/index.ts';

export const Words = Schema.Struct({
  words: Schema.Array(
    Schema.Struct({
      text: Schema.String,
      start: Schema.Finite,
      end: Schema.Finite,
    }),
  ),
});

export const FoundCuts = Schema.Struct({
  cuts: Schema.Array(
    Schema.Struct({
      from: Schema.Int,
      to: Schema.Int,
      kind: Schema.Literals(['Ad', 'Ask', 'FillerTalk']),
      lightest: Schema.Literals(['Light', 'Normal', 'Heavy']),
      reason: Schema.String,
    }),
  ),
});

export const Cuts = Schema.Struct({ cuts: Notes.fields.cuts });

export { Summary };
