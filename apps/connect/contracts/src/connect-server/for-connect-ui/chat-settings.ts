import { Schema } from 'effect';
import { Effort } from './agents.ts';

export const ChatSettings = Schema.Struct({
  model: Schema.NullOr(Schema.String),
  effort: Schema.NullOr(Effort),
  speed: Schema.NullOr(Schema.String),
});

export type ChatSettings = typeof ChatSettings.Type;
