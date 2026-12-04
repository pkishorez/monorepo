import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Replica } from '@kestack/std-toolkit/replica';
import { Harness, Settings } from '@kestack/connect-plugin-code/api';

export const GROUP_BYS = ['none', 'computer', 'project'] as const;

export const GroupBy = Schema.Literals(GROUP_BYS);
export type GroupBy = typeof GroupBy.Type;

export const Prefs = EntityESchema.make('Prefs', 'id', {
  groupBy: GroupBy,
}).build();
export type Prefs = typeof Prefs.Type;

export const PREFS = 'prefs';

export const Choice = Schema.Struct({ harness: Harness, ...Settings.fields });
export type Choice = typeof Choice.Type;

export const Chosen = EntityESchema.make('Chosen', 'id', Choice.fields).build();
export type Chosen = typeof Chosen.Type;

export const CHOSEN_LAST = 'last';

export const CodeDevice = Replica.make('code-device', {
  collections: {
    prefs: { schema: Prefs },
    chosen: { schema: Chosen },
  },
});
