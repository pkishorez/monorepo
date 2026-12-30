import { Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';

export const ReduceMotion = Replica.preference('reduce-motion', {
  schema: Schema.Literals(['system', 'on', 'off']),
  default: 'system',
});
