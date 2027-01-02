import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ArchiveChat,
  Computer,
  ForgetMemory,
  KnownAgents,
  KnownChats,
  KnownFilesToSend,
  KnownMemories,
  KnownMessagesToSend,
  MakePrimary,
  MemorySeen,
  MessagesOfChat,
  RenameChat,
  RestoreMemory,
  SentMessages,
  UnarchiveChat,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../shared/index.ts';
import { Sending, Went, YourApp } from '../../shared/index.ts';

export const ChatId = Schema.String.annotate({
  examples: ['a-chat', 'another'],
});

export const Why = Schema.String.annotate({
  examples: ['The disk of this Computer is full'],
});

const MemoryId = Schema.String.annotate({ examples: ['short'] });

export const ForgetAsked = Schema.Struct({ memoryId: MemoryId }).annotate({
  title: 'Forget',
  description:
    'Leaves this out of every new chat on this Computer, until Undo puts it back.',
});

export const UndoAsked = Schema.Struct({}).annotate({
  title: 'Undo',
  description: 'Puts back what was just archived or forgotten.',
});

export const Removed = Schema.TaggedUnion({
  Chats: {
    chats: Schema.Array(
      Schema.Struct({ chatId: Schema.String, title: Schema.String }),
    ),
  },
  Memory: { memory: MemorySeen },
});

export const AssistantShape = Actor.define('Assistant', {
  description:
    'The Assistant on one Computer: its chats, the one that is open, and what it remembers',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(
      KnownAgents,
      KnownChats,
      MessagesOfChat,
      RenameChat,
      ArchiveChat,
      UnarchiveChat,
      KnownMemories,
      ForgetMemory,
      RestoreMemory,
      MakePrimary,
      KnownMessagesToSend,
      KnownFilesToSend,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    computers: Schema.Array(Computer),
    apps: Schema.Array(YourApp),
    isPrimary: Schema.Boolean,
    inArchive: Schema.Boolean,
    chatId: Schema.NullOr(Schema.String),
    agents: Schema.Array(Schema.String),
    sending: Schema.NullOr(Sending),
    justClosed: Schema.NullOr(Schema.String),
  },
  model: {
    refused: Schema.NullOr(Why),
    removed: Schema.NullOr(Removed),
    stopsFirst: Schema.NullOr(Schema.String),
  },
  message: {
    Went,
    RenameAsked: Schema.Struct({
      chatId: ChatId,
      title: Schema.String.annotate({ examples: ['My todos'] }),
    }).annotate({
      title: 'Rename a chat',
      description: 'Gives a chat another name.',
    }),
    ArchiveAsked: Schema.Struct({ chatId: ChatId }).annotate({
      title: 'Archive a chat',
      description:
        'Moves a chat to the archive, until Undo puts it back. One that still works or waits for an answer asks first.',
    }),
    StopAndArchiveAsked: Schema.Struct({}).annotate({
      title: 'Stop and archive',
      description: 'Stops the chat it asked about, and archives it.',
    }),
    KeepAsked: Schema.Struct({}).annotate({
      title: 'Keep it',
      description: 'Leaves the chat it asked about as it is.',
    }),
    ArchiveFinishedAsked: Schema.Struct({}).annotate({
      title: 'Archive finished chats',
      description:
        'Moves every chat to the archive, but those that work, wait for an answer, or have a message on its way.',
    }),
    BringBackAsked: Schema.Struct({ chatId: ChatId }).annotate({
      title: 'Bring a chat back',
      description: 'Takes a chat out of the archive, to go on with it.',
    }),
    ForgetAsked,
    UndoAsked,
    PrimaryAsked: Schema.Struct({}).annotate({
      title: 'Always open here',
      description:
        'Makes this Computer the primary one: the Assistant opens on it from now on.',
    }),
    ChatGone: { chatId: ChatId },
    Done: {},
    Refused: { why: Why },
    NoticeGone: { notice: Schema.Literals(['refused', 'removed']) },
    NotRemoved: { id: Schema.String, why: Why },
    NotRestored: { removed: Removed, why: Why },
  },
  emits: { Went, ChatGone: { chatId: ChatId } },
  data: {
    agents: KnownAgents.data,
    chats: KnownChats.data,
    memories: KnownMemories.data,
    sent: SentMessages.data,
    messages: KnownMessagesToSend.data,
    files: KnownFilesToSend.data,
  },
});

export type Removed = typeof Removed.Type;

export type Chats = Extract<Removed, { readonly _tag: 'Chats' }>['chats'];
