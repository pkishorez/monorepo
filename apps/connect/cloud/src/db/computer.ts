import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const ComputerRecord = EntityESchema.make('Computer', 'computerId', {
  userId: Schema.String,
  name: Schema.String,
  launcherVersion: Schema.String,
  connectVersion: Schema.String,
  status: Schema.String,
  why: Schema.NullOr(Schema.String),
  lastHeardAt: Schema.String,
  removedAt: Schema.NullOr(Schema.String),
}).build();

export type ComputerRecord = typeof ComputerRecord.Type;
