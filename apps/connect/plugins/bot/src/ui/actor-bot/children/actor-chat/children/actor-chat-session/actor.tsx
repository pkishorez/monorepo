import { Effect } from 'effect';
import { eq } from '@tanstack/db';
import { Query } from '@kestack/std-toolkit/replica';
import { BotReplica } from '../../../../logic/shared/index.ts';
import { ChatSessionProps } from './logic/shared/index.ts';

export const ChatSession = Query.make('ChatSession', {
  props: ChatSessionProps,
  from: ({ props }) => Effect.all({ bot: BotReplica.get(props.computer) }),
  query:
    ({ props }, { bot }) =>
    (q) =>
      q
        .from({ session: bot.sessions })
        .where(({ session }) => eq(session.id, props.session)),
});
