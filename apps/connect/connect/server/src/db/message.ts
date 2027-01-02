import { Schema } from 'effect';
import { ChatFile } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const MessageRecord = EntityESchema.make('Message', 'messageId', {
  chatId: Schema.String,
  record: Schema.String,
  due: Schema.NullOr(Schema.Finite),
})
  .evolve(
    'v2',
    {
      due: null,
      files: Schema.Array(ChatFile),
      promptId: Schema.NullOr(Schema.String),
      text: Schema.NullOr(Schema.String),
    },
    ({ due: _due, ...kept }) => ({
      ...kept,
      files: [],
      promptId: null,
      text: null,
    }),
  )
  .build();

export type MessageRecord = typeof MessageRecord.Type;
