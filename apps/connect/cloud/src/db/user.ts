import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const UserRecord = EntityESchema.make('User', 'userId', {
  connectVersion: Schema.String,
}).build();
