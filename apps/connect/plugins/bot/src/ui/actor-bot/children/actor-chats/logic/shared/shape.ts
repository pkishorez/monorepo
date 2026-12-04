import { Schema } from 'effect';
import type { InitialQueryBuilder } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { BotReplica } from '../../../../logic/shared/index.ts';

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

export const ChatsShape = Actor.define('Chats', {
  description:
    'The chats of every bot Instance, newest first, as this device saved them, grouped by Instance, each a link to its page, the open one marked.',
  requires: [ConnectUiHost, BotReplica, Navigation],
  props: Schema.Struct({
    keys: Schema.Array(Schema.String),
    current: Schema.NullOr(
      Schema.Struct({ key: Schema.String, chat: Schema.String }),
    ),
  }),
  data: { chats: ListedChats.result, instances: PluginUi.instances },
  message: {
    FirstFound: { key: Schema.String, chat: Schema.String },
  },
});
