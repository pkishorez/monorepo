import { StdTable } from '@kestack/std-toolkit/db';
import { Chat, Message } from '../../contract/index.ts';
import { ResumeRecord } from './resume.ts';

const bot = StdTable.define('bot')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const chats = bot
  .entity(Chat)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

const messages = bot
  .entity(Message)
  .primary({ pk: ['chat'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const botTable = StdTable.make(bot, { chats, messages });

const claude = StdTable.define('claude').primary('pk', 'sk').build();

const resumes = claude.entity(ResumeRecord).primary().build();

export const claudeTable = StdTable.make(claude, { resumes });
