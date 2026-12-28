import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const MessageRecord = EntityESchema.make('Message', 'messageId', {
  chatId: Schema.String,
  record: Schema.String,
}).build();

export type MessageRecord = typeof MessageRecord.Type;
