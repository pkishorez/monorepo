import { Effect } from 'effect';
import { eq } from '@tanstack/db';
import { Query } from '@kestack/std-toolkit/replica';
import { BotReplica } from '../../../../logic/shared/index.ts';
import { ChatMessagesProps } from './logic/shared/index.ts';

export const ChatMessages = Query.make('ChatMessages', {
  props: ChatMessagesProps,
  from: ({ props }) => Effect.all({ bot: BotReplica.get(props.computer) }),
  query:
    ({ props }, { bot }) =>
    (q) =>
      q
        .from({ message: bot.messages })
        .where(({ message }) => eq(message.session, props.session)),
});
