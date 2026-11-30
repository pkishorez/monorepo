import { Schema } from 'effect';
import type { InitialQueryBuilder } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { BotReplica } from '../../../../logic/shared/index.ts';

const sessionsOf = (q: InitialQueryBuilder, computer: string, at: number) => {
  const alias = `session${at}` as 'session';
  return q
    .from({ [alias]: BotReplica.at(computer).sessions } as {
      session: ReturnType<typeof BotReplica.at>['sessions'];
    })
    .select((row) => ({ ...row[alias], computer }));
};

export const ListedChats = Replica.read('ListedChats', {
  uses: [BotReplica],
  args: Schema.Struct({ computers: Schema.Array(Schema.String) }),
  query:
    ({ computers }) =>
    (q) => {
      const [first, ...others] = computers;
      if (first === undefined)
        throw new Error('ListedChats reads the chats of one Computer or more');
      return q.unionAll(
        sessionsOf(q, first, 0),
        ...others.map((computer, at) => sessionsOf(q, computer, at + 1)),
      );
    },
});

export const ChatsShape = Actor.define('Chats', {
  description:
    'Every chat on every reachable Computer that runs bot, read from the bot Replica of each.',
  requires: [BotReplica],
  props: Schema.Struct({ computers: Schema.Array(Schema.String) }),
  data: { chats: ListedChats.result },
});
