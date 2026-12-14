import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const TokenRecord = EntityESchema.make('McpToken', 'id', {
  userId: Schema.String,
  name: Schema.String,
  hash: Schema.String,
  createdAt: Schema.Finite,
}).build();

export type TokenRecord = typeof TokenRecord.Type;
