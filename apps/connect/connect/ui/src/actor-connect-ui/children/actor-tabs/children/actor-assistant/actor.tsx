import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  ArchiveChat,
  ForgetMemory,
  KnownAgents,
  KnownChats,
  KnownFilesToSend,
  KnownMemories,
  KnownMessagesToSend,
  MakePrimary,
  RenameChat,
  RestoreMemory,
  SentMessages,
  UnarchiveChat,
} from '../../../../../replica/index.ts';
import { Archived, ArchivedView } from './children/actor-archived/index.ts';
import { Chat, ChatView } from './children/actor-chat/index.ts';
import { ask, forgetChats } from './effects.ts';
import { AssistantShape } from './shape.ts';
import type { Chats, Removed } from './shape.ts';
import { agentOf, chatSeen, onComputer } from '../../shared/index.ts';
import {
  chatsFinished,
  chatShown,
  chatsRead,
  isBusy,
  listedNow,
  memoriesSeen,
  needsAnswer,
  removedWithout,
  unsentIn,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const ANSWERED = {
  done: () => ({ _tag: 'Done' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'Refused', why: message }) as const,
};

const orNotRemoved = (id: string) => ({
  ...ANSWERED,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotRemoved', id, why: message }) as const,
});

const restore = (at: ReturnType<typeof onComputer>, removed: Removed) => {
  const answers = {
    ...ANSWERED,
    failed: ({ message }: { readonly message: string }) =>
      ({ _tag: 'NotRestored', removed, why: message }) as const,
  };
  switch (removed._tag) {
    case 'Chats':
      return removed.chats.map((chat) =>
        UnarchiveChat.run(
          { ...at, chatId: chat.chatId },
          {
            ...ANSWERED,
            failed: ({ message }: { readonly message: string }) =>
              ({
                _tag: 'NotRestored',
                removed: { _tag: 'Chats', chats: [chat] },
                why: message,
              }) as const,
          },
        ),
      );
    case 'Memory':
      return RestoreMemory.run({ ...at, memory: removed.memory }, answers);
  }
};

const NOTHING_SAID = { refused: null, removed: null };

const archived = (at: ReturnType<typeof onComputer>, seen: Chats) => {
  const chats = seen.map(({ chatId, title }) => ({ chatId, title }));
  return {
    model: {
      refused: null,
      stopsFirst: null,
      removed: { _tag: 'Chats', chats },
    },
    command: chats.map(({ chatId }) =>
      ArchiveChat.run({ ...at, chatId }, orNotRemoved(chatId)),
    ),
  } as const;
};

export const Assistant = AssistantShape.build({
  init: () => ({
    model: { ...NOTHING_SAID, stopsFirst: null },
  }),
  data: {
    agents: KnownAgents.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
    chats: KnownChats.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
    memories: KnownMemories.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
    sent: SentMessages.read(),
    messages: KnownMessagesToSend.read(({ props }) => onComputer(props)),
    files: KnownFilesToSend.read(({ props }) => onComputer(props)),
  },
  workers: {
    forgetChats: { each: listedNow, run: forgetChats },
    ask: { each: (self) => (needsAnswer(self) ? ['now'] : []), run: ask },
  },
  on: {
    Went: ({ to }, { props }) => ({
      model:
        to._tag === 'Assistant' &&
        to.computerId === props.computer.computerId &&
        to.chatId === null &&
        to.drawer === null &&
        to.inArchive !== true
          ? { refused: null }
          : NOTHING_SAID,
      emit: { _tag: 'Went', to },
    }),
    RenameAsked: ({ chatId, title }, { props }) => ({
      model: NOTHING_SAID,
      command: RenameChat.run(
        { ...onComputer(props), chatId, title },
        ANSWERED,
      ),
    }),
    ArchiveAsked: ({ chatId }, self) => {
      const chat = chatSeen(self, chatId);
      if (chat === null) return {};
      return isBusy(chat)
        ? { model: { stopsFirst: chatId } }
        : {
            ...archived(onComputer(self.props), [chat]),
            emit: { _tag: 'ChatGone', chatId },
          };
    },
    StopAndArchiveAsked: (_, self) => {
      const { stopsFirst } = self.model;
      const chat = stopsFirst === null ? null : chatSeen(self, stopsFirst);
      return chat === null
        ? { model: { stopsFirst: null } }
        : {
            ...archived(onComputer(self.props), [chat]),
            emit: { _tag: 'ChatGone', chatId: chat.chatId },
          };
    },
    KeepAsked: () => ({ model: { stopsFirst: null } }),
    ArchiveFinishedAsked: (_, self) => {
      const chats = chatsFinished(self);
      if (chats.length === 0) return {};
      const open = chats.find(({ chatId }) => chatId === self.props.chatId);
      return {
        ...archived(onComputer(self.props), chats),
        ...(open !== undefined && {
          emit: { _tag: 'ChatGone', chatId: open.chatId } as const,
        }),
      };
    },
    BringBackAsked: ({ chatId }, { props }) => {
      const at = onComputer(props);
      return {
        model: NOTHING_SAID,
        command: UnarchiveChat.run({ ...at, chatId }, ANSWERED),
        ...(props.chatId === chatId && {
          emit: {
            _tag: 'Went',
            to: {
              _tag: 'Assistant',
              computerId: at.computer,
              chatId,
              drawer: null,
            },
          } as const,
        }),
      };
    },
    UndoAsked: (_, { props, model: { removed } }) =>
      removed === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: restore(onComputer(props), removed),
          },
    ForgetAsked: ({ memoryId }, self) => {
      const at = onComputer(self.props);
      const memory = memoriesSeen(self)?.find(
        (one) => one.memoryId === memoryId,
      );
      return memory === undefined
        ? {}
        : {
            model: { refused: null, removed: { _tag: 'Memory', memory } },
            command: ForgetMemory.run(
              { ...at, memoryId },
              orNotRemoved(memoryId),
            ),
          };
    },
    PrimaryAsked: (_, { props }) => ({
      model: NOTHING_SAID,
      command: MakePrimary.run(
        { account: props.account.id, computerId: props.computer.computerId },
        ANSWERED,
      ),
    }),
    NotStarted: ({ chatId }) => ({ emit: { _tag: 'ChatGone', chatId } }),
    Done: () => ({}),
    Refused: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: ({ notice }) => ({ model: { [notice]: null } }),
    NotRemoved: ({ id, why }, { model: { removed } }) => ({
      model: {
        refused: why,
        removed: removed === null ? null : removedWithout(removed, id),
      },
    }),
    NotRestored: ({ removed, why }) => ({
      model: { refused: why, removed },
    }),
  },
  children: {
    archived: Actor.child(Archived, {
      each: ({ props }) => (props.inArchive ? ['archive'] : []),
      key: (which) => which,
      props: ({ props }) => ({
        account: props.account,
        computer: props.computer,
        chatId: props.chatId,
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        BroughtBack: ({ chatId }) => ({ _tag: 'BringBackAsked', chatId }),
        ChatGone: ({ chatId }) => ({ _tag: 'NotStarted', chatId }),
      },
    }),
    chat: Actor.child(Chat, {
      each: ({ props }) => {
        const drawn = props.chatId ?? props.justClosed;
        return drawn === null ? [] : [drawn];
      },
      key: (chatId) => chatId,
      props: (self) => {
        const chat = chatShown(self, self.row);
        return {
          account: self.props.account,
          connections: self.props.connections,
          computer: self.props.computer,
          computers: self.props.computers,
          apps: self.props.apps,
          chatId: self.row,
          inArchive: self.props.inArchive,
          agents: self.row === self.props.chatId ? self.props.agents : [],
          chat,
          agent: chat === null ? null : agentOf(self, chat.agentId),
          sending:
            self.props.sending?.chatId === self.row
              ? self.props.sending.promptId
              : null,
          hasStarted: chatSeen(self, self.row) !== null,
          unsent: unsentIn(self, self.row),
          refused: self.model.refused,
          removed: self.model.removed,
          memories: memoriesSeen(self),
          isComing:
            self.props.sending?.chatId === self.row ||
            chatsRead(self)._tag === 'Pending',
        };
      },
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        Renamed: ({ title }, chatId) => ({
          _tag: 'RenameAsked',
          chatId,
          title,
        }),
        Gone: (_, chatId) => ({ _tag: 'NotStarted', chatId }),
        Archived: (_, chatId) => ({ _tag: 'ArchiveAsked', chatId }),
        BroughtBack: (_, chatId) => ({ _tag: 'BringBackAsked', chatId }),
        Forgotten: ({ memoryId }) => ({ _tag: 'ForgetAsked', memoryId }),
        Undone: () => ({ _tag: 'UndoAsked' }),
      },
    }),
  },
});

export const AssistantView = View.make(Assistant, (self) => (
  <Body
    {...self}
    archived={self.children.archived.map((one) => (
      <ArchivedView key={one.key} instance={one} />
    ))}
    chat={self.children.chat.map((one) => (
      <ChatView key={one.key} instance={one} />
    ))}
  />
));
