import { Schema } from 'effect';
import type { InitialQueryBuilder } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { BotReplica, Instance } from '../../../../logic/shared/index.ts';

const chatsOn = (q: InitialQueryBuilder, key: string, at: number) => {
  const alias = `chat${at}` as 'chat';
  return q
    .from({ [alias]: BotReplica.at(key).chats } as {
      chat: ReturnType<typeof BotReplica.at>['chats'];
    })
    .select((row) => ({ ...row[alias], key }));
};

export const ListedChats = Replica.read('ListedChats', {
  uses: [BotReplica],
  args: Schema.Struct({ keys: Schema.Array(Schema.String) }),
  query:
    ({ keys }) =>
    (q) => {
      const [first, ...others] = keys;
      if (first === undefined)
        throw new Error('ListedChats reads the chats of one Instance or more');
      return q.unionAll(
        chatsOn(q, first, 0),
        ...others.map((key, at) => chatsOn(q, key, at + 1)),
      );
    },
});

const Current = Schema.Struct({ key: Schema.String, chat: Schema.String });

export const ChatsShape = Actor.define('Chats', {
  description:
    'The chats of every bot Instance, newest first, as this device saved them, one section per Instance.',
  requires: [BotReplica],
  props: Schema.Struct({
    instances: Schema.Array(Instance),
    online: Schema.Boolean,
    current: Schema.NullOr(Current),
  }),
  data: { chats: ListedChats.result },
  message: {
    Picked: Schema.Struct({
      key: Schema.String,
      chat: Schema.String,
    }).annotate({
      description:
        'Open one chat, by its bot Instance as `<computer>/<instance>` and its id',
    }),
  },
  emits: { Opened: Current },
});
