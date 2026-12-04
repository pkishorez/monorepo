import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const HarnessSetting = EntityESchema.make('HarnessSetting', 'harness', {
  enabled: Schema.Boolean,
}).build();
