import { Schema } from 'effect';
import { ChatFile } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const MessageRecord = EntityESchema.make('Message', 'messageId', {
  chatId: Schema.String,
  record: Schema.String,
  due: Schema.NullOr(Schema.Finite),
})
  .evolve('v2', { files: Schema.Array(ChatFile) }, (before) => ({
    ...before,
    files: [],
  }))
  .build();

export type MessageRecord = typeof MessageRecord.Type;
