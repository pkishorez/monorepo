import { StdTable, type StdTableService } from '@kestack/std-toolkit/db';
import { Project, Session } from '../../contract/index.ts';
import { HarnessSetting } from './harness-setting.ts';
import { RawRecord } from './raw-record.ts';

const table = StdTable.define('code')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const records = table
  .entity(RawRecord)
  .primary({ pk: ['session'] })
  .build();

const sessions = table
  .entity(Session)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

const projects = table
  .entity(Project)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

const settings = table.entity(HarnessSetting).primary().build();

export const codeTable = StdTable.make(table, {
  records,
  sessions,
  projects,
  settings,
});

export type CodeTable = StdTableService<'code'>;
