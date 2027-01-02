import { View } from '@kestack/kabuki/react';
import { Replica } from '@kestack/replica-toolkit';
import {
  KnownChats,
  RemoveChat,
  RestoreChat,
} from '../../../../../../../replica/index.ts';
import type { ChatSeen } from '../../../../../../../replica/index.ts';
import { onComputer } from '../../../../shared/index.ts';
import { chatsArchived } from '../../shared/index.ts';
import { ArchivedShape } from './shape.ts';
import { Body } from './view/index.ts';

interface Failure {
  readonly message: string;
}

const done = () => ({ _tag: 'Done' }) as const;

const deleting = (
  at: ReturnType<typeof onComputer>,
  chats: ReadonlyArray<ChatSeen>,
) => ({
  model: { refused: null, deleted: chats },
  command: chats.map(({ chatId }) =>
    RemoveChat.run(
      { ...at, chatId },
      {
        done,
        failed: ({ message }: Failure) =>
          ({ _tag: 'NotDeleted', chatId, why: message }) as const,
      },
    ),
  ),
});

export const Archived = ArchivedShape.build({
  init: () => ({ model: { refused: null, deleted: [] } }),
  data: {
    chats: KnownChats.read(({ props }) => onComputer(props)),
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    BringBackAsked: ({ chatId }) => ({
      emit: { _tag: 'BroughtBack', chatId },
    }),
    DeleteAsked: ({ chatId }, self) => ({
      ...deleting(
        onComputer(self.props),
        chatsArchived(self)
          .filter((chat) => chat.chatId === chatId)
          .map(Replica.value),
      ),
      emit: { _tag: 'ChatGone', chatId },
    }),
    DeleteAllAsked: (_, self) => {
      const chats = chatsArchived(self).map(Replica.value);
      const open = chats.find(({ chatId }) => chatId === self.props.chatId);
      return {
        ...deleting(onComputer(self.props), chats),
        ...(open !== undefined && {
          emit: { _tag: 'ChatGone', chatId: open.chatId } as const,
        }),
      };
    },
    UndoAsked: (_, { props, model: { deleted } }) => ({
      model: { refused: null, deleted: [] },
      command: deleted.map((chat) =>
        RestoreChat.run(
          { ...onComputer(props), chat },
          {
            done,
            failed: ({ message }: Failure) =>
              ({ _tag: 'NotRestored', chat, why: message }) as const,
          },
        ),
      ),
    }),
    Done: () => ({}),
    NotDeleted: ({ chatId, why }, { model: { deleted } }) => ({
      model: {
        refused: why,
        deleted: deleted.filter((chat) => chat.chatId !== chatId),
      },
    }),
    NotRestored: ({ chat, why }, { model: { deleted } }) => ({
      model: { refused: why, deleted: [...deleted, chat] },
    }),
    NoticeGone: ({ notice }) => ({
      model: notice === 'refused' ? { refused: null } : { deleted: [] },
    }),
  },
});

export const ArchivedView = View.make(Archived, (self) => <Body {...self} />);
