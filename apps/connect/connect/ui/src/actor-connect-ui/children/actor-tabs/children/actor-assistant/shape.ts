import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChatSeen,
  Computer,
  KnownAgents,
  KnownChats,
  MakePrimary,
  MessagesOfChat,
  RemoveChat,
  RenameChat,
  RestoreChat,
  SendToChat,
  StartChat,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../shared/index.ts';
import { Went, YourApp } from '../../shared/index.ts';

export const ChatId = Schema.String.annotate({
  examples: ['a-chat', 'another'],
});

export const Why = Schema.String.annotate({
  examples: ['The disk of this Computer is full'],
});

export const NewPrompt = Schema.Struct({
  promptId: Schema.String.annotate({ examples: ['first', 'second'] }),
  text: Schema.String.annotate({ examples: ['What is on my list?'] }),
});

const AgentId = Schema.String.annotate({ examples: ['claude', 'codex'] });

const AppId = Schema.String.annotate({ examples: ['todos', 'library'] });

export const AppSwitched = Schema.Struct({
  app: AppId,
  isOn: Schema.Boolean,
});

const Without = Schema.Array(AppId);

const PromptId = NewPrompt.fields.promptId;

export const NotSent = Schema.Struct({
  chatId: ChatId,
  ...NewPrompt.fields,
  agentId: AgentId,
  without: Without,
  why: Why,
});

export const AssistantShape = Actor.define('Assistant', {
  description:
    'The Assistant on one Computer: its chats, a new one started with the first thing written, the one that is open, and what could not be sent',
  requires: [
    Cloud,
    ConnectServer,
    ...Replica.requires(
      KnownAgents,
      KnownChats,
      MessagesOfChat,
      StartChat,
      SendToChat,
      RenameChat,
      RemoveChat,
      RestoreChat,
      MakePrimary,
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
  },
  model: {
    agentId: Schema.NullOr(AgentId),
    without: Without,
    started: Schema.Array(Schema.String),
    unsent: Schema.Array(NotSent),
    refused: Schema.NullOr(Why),
    removed: Schema.NullOr(ChatSeen),
  },
  message: {
    Went,
    StartAsked: Schema.Struct({
      chatId: ChatId,
      ...NewPrompt.fields,
    }).annotate({
      title: 'Start a chat',
      description:
        'Starts a chat on this Computer with the first thing asked, and opens it. Its two ids are new ones.',
    }),
    AgentChosen: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Choose the agent of a new chat',
      description:
        'The next chat started here works with this agent, and stays with it.',
    }),
    AppSwitched: AppSwitched.annotate({
      title: 'Choose the Apps of a new chat',
      description:
        'Says whether the next chat started here uses this App. It uses every App unless told otherwise.',
    }),
    SendAsked: { chatId: ChatId, ...NewPrompt.fields },
    RetryAsked: Schema.Struct({ promptId: PromptId }).annotate({
      title: 'Try again',
      description: 'Sends something that could not be sent, once more.',
    }),
    DropAsked: Schema.Struct({ promptId: PromptId }).annotate({
      title: 'Don’t send it',
      description: 'Forgets something that could not be sent.',
    }),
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
    UndoAsked: Schema.Struct({}).annotate({
      title: 'Undo',
      description: 'Puts back the chat that was just removed.',
    }),
    PrimaryAsked: Schema.Struct({}).annotate({
      title: 'Always open here',
      description:
        'Makes this Computer the primary one: the Assistant opens on it from now on.',
    }),
    Started: { chatId: ChatId },
    NotSent,
    Arrived: { promptId: PromptId },
    Done: {},
    Refused: { why: Why },
    NotRemoved: { chatId: ChatId, why: Why },
    NotRestored: { chat: ChatSeen, why: Why },
  },
  emits: { Went, ChatGone: { chatId: ChatId } },
  data: { agents: KnownAgents.data, chats: KnownChats.data },
});
