import type { StdTableService } from '@kestack/std-toolkit/db';

export { botTable, claudeTable } from './table.ts';
export { ResumeRecord } from './resume.ts';

export type BotTable = StdTableService<'bot'>;
export type ClaudeTable = StdTableService<'claude'>;
