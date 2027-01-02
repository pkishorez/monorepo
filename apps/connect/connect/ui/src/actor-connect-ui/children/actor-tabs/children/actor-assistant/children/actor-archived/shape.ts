import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChatSeen,
  Computer,
  KnownChats,
  RemoveChat,
  RestoreChat,
} from '../../../../../../../replica/index.ts';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account } from '../../../../../../shared/index.ts';
import { Went } from '../../../../shared/index.ts';
import { ChatId, Why } from '../../shape.ts';

export const Deleted = Schema.Array(ChatSeen);

export const ArchivedShape = Actor.define('Archived', {
  description:
    'The archive of one Computer: the chats put away, to read, bring back or delete for good',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(KnownChats, RemoveChat, RestoreChat),
  ],
  props: {
    account: Account,
    computer: Computer,
    chatId: Schema.NullOr(Schema.String),
  },
  model: {
    refused: Schema.NullOr(Why),
    deleted: Deleted,
  },
  message: {
    Went,
    BringBackAsked: Schema.Struct({ chatId: ChatId }).annotate({
      title: 'Bring a chat back',
      description: 'Takes a chat out of the archive, to go on with it.',
    }),
    DeleteAsked: Schema.Struct({ chatId: ChatId }).annotate({
      title: 'Delete a chat',
      description:
        'Deletes an archived chat and its files for good, until Undo puts it back.',
    }),
    DeleteAllAsked: Schema.Struct({}).annotate({
      title: 'Delete all',
      description:
        'Deletes every archived chat for good, until Undo puts them back.',
    }),
    UndoAsked: Schema.Struct({}).annotate({
      title: 'Undo',
      description: 'Puts back what was just deleted.',
    }),
    Done: {},
    NotDeleted: { chatId: ChatId, why: Why },
    NotRestored: { chat: ChatSeen, why: Why },
    NoticeGone: { notice: Schema.Literals(['refused', 'deleted']) },
  },
  emits: {
    Went,
    BroughtBack: { chatId: ChatId },
    ChatGone: { chatId: ChatId },
  },
  data: { chats: KnownChats.data },
});
