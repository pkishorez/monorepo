import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Replica } from '@kestack/std-toolkit/replica';

export const GROUP_BYS = ['none', 'computer', 'project'] as const;

export const GroupBy = Schema.Literals(GROUP_BYS);
export type GroupBy = typeof GroupBy.Type;

export const Prefs = EntityESchema.make('Prefs', 'id', {
  groupBy: GroupBy,
}).build();
export type Prefs = typeof Prefs.Type;

export const PREFS = 'prefs';

export const CodeDevice = Replica.make('code-device', {
  collections: { prefs: { schema: Prefs } },
});
