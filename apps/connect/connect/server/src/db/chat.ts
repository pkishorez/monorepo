import { Schema } from 'effect';
import { SessionSchema } from '@kestack/ai-toolkit/projection';
import { ChatPrompt } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const ChatRecord = EntityESchema.make('Chat', 'chatId', {
  list: Schema.Literal('all'),
  title: Schema.String,
  agentId: Schema.String,
  startedAt: Schema.Finite,
  saidAt: Schema.Finite,
  removedAt: Schema.NullOr(Schema.Finite),
  prompts: Schema.Array(ChatPrompt),
  begun: Schema.NullOr(ChatPrompt),
  session: Schema.NullOr(SessionSchema),
  problem: Schema.NullOr(Schema.String),
  without: Schema.Array(Schema.String),
}).build();

export type ChatRecord = typeof ChatRecord.Type;
