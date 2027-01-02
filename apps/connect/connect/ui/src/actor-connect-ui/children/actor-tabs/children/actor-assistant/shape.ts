import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangeSchedule,
  ChatSeen,
  Computer,
  ForgetMemory,
  KnownAgents,
  KnownChats,
  KnownFilesToSend,
  KnownMemories,
  KnownMessagesToSend,
  KnownSchedules,
  MakePrimary,
  MemorySeen,
  MessagesOfChat,
  RemoveChat,
  RemoveSchedule,
  RenameChat,
  RestoreChat,
  RestoreMemory,
  RestoreSchedule,
  ScheduleChange,
  ScheduleSeen,
  SentMessages,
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

const ScheduleId = Schema.String.annotate({ examples: ['cleanup'] });

const MemoryId = Schema.String.annotate({ examples: ['short'] });

export const ScheduleChangeAsked = Schema.Struct({
  scheduleId: ScheduleId,
  change: ScheduleChange.annotate({
    examples: [{ isOn: false }, { isOn: true }],
  }),
}).annotate({
  title: 'Change something scheduled',
  description: 'Pauses it, turns it on again, or gives it another time.',
});

export const ScheduleRemoveAsked = Schema.Struct({
  scheduleId: ScheduleId,
}).annotate({
  title: 'Remove from Scheduled',
  description: 'Never does this again, until Undo puts it back.',
});

export const ForgetAsked = Schema.Struct({ memoryId: MemoryId }).annotate({
  title: 'Forget',
  description:
    'Leaves this out of every new chat on this Computer, until Undo puts it back.',
});

export const UndoAsked = Schema.Struct({}).annotate({
  title: 'Undo',
  description: 'Puts back what was just removed or forgotten.',
});

export const Removed = Schema.TaggedUnion({
  Chat: { chat: ChatSeen, hadSchedules: Schema.Boolean },
  Schedule: { schedule: ScheduleSeen },
  Memory: { memory: MemorySeen },
});

export const AssistantShape = Actor.define('Assistant', {
  description:
    'The Assistant on one Computer: its chats, the one that is open, what is scheduled and what it remembers',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(
      KnownAgents,
      KnownChats,
      MessagesOfChat,
      RenameChat,
      RemoveChat,
      RestoreChat,
      KnownSchedules,
      ChangeSchedule,
      RemoveSchedule,
      RestoreSchedule,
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
    chatId: Schema.NullOr(Schema.String),
    agents: Schema.Array(Schema.String),
    sending: Schema.NullOr(Sending),
    justClosed: Schema.NullOr(Schema.String),
  },
  model: {
    refused: Schema.NullOr(Why),
    removed: Schema.NullOr(Removed),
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
    RemoveAsked: Schema.Struct({ chatId: ChatId }).annotate({
      title: 'Remove a chat',
      description: 'Takes a chat off the list, until Undo puts it back.',
    }),
    ScheduleChangeAsked,
    ScheduleRemoveAsked,
    ForgetAsked,
    UndoAsked,
    PrimaryAsked: Schema.Struct({}).annotate({
      title: 'Always open here',
      description:
        'Makes this Computer the primary one: the Assistant opens on it from now on.',
    }),
    NotStarted: { chatId: ChatId },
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
    schedules: KnownSchedules.data,
    memories: KnownMemories.data,
    sent: SentMessages.data,
    messages: KnownMessagesToSend.data,
    files: KnownFilesToSend.data,
  },
});

export type Removed = typeof Removed.Type;
