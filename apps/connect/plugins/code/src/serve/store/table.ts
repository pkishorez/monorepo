import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Project, Session } from '../../plugin.ts';

export const Writer = Schema.Literals([
  'claude',
  'codex',
  'antigravity',
  'code',
]);
export type Writer = typeof Writer.Type;

export const RawRecord = EntityESchema.make('RawRecord', 'id', {
  session: Schema.String,
  writer: Writer,
  record: Schema.String,
  at: Schema.Finite,
}).build();
export type RawRecord = typeof RawRecord.Type;

export const HarnessSetting = EntityESchema.make('HarnessSetting', 'harness', {
  enabled: Schema.Boolean,
}).build();

export const codeTable = StdTable.make('code')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const rawRecords = codeTable
  .entity(RawRecord)
  .primary({ pk: ['session'] })
  .build();

export const sessionRecords = codeTable
  .entity(Session)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const projectRecords = codeTable
  .entity(Project)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const harnessSettings = codeTable
  .entity(HarnessSetting)
  .primary()
  .build();
