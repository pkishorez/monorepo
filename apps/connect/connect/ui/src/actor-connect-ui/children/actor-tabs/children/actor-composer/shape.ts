import { Schema } from 'effect';
import { Word } from '@kestack/plugin-voice';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangeChat,
  ChatSettings,
  Computer,
  KnownAgents,
  KnownChats,
  SendToChat,
  StartChat,
  UseApp,
} from '../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { Microphone } from '../../../../capabilities/microphone/contract/index.ts';
import { Account, Connections, TalkId } from '../../../../shared/index.ts';
import { AssistantPlace, Went, YourApp } from '../../shared/index.ts';

const ChatId = Schema.String.annotate({ examples: ['a-chat', 'another'] });

const PromptId = Schema.String.annotate({ examples: ['first', 'second'] });

const ComputerId = Schema.String.annotate({
  examples: ['ada-macbook', 'ada-mini'],
});

const Text = Schema.String.annotate({
  examples: ['', 'What is on my list?'],
});

const Words = Schema.Array(Word).annotate({
  examples: [[], [{ text: 'Hello', atMs: 0, endMs: 300 }]],
});

const Preparing = Schema.NullOr(Schema.Number).annotate({
  examples: [null, 0.5],
});

const Why = Schema.String.annotate({
  examples: ['The disk of this Computer is full'],
});

const AgentId = Schema.String.annotate({ examples: ['claude', 'codex'] });

const AppId = Schema.String.annotate({ examples: ['todos', 'library'] });

const NoteId = Schema.String.annotate({ examples: ['a-note'] });

const Settings = ChatSettings.annotate({
  examples: [
    { _tag: 'Claude', model: 'opus', effort: 'high', speed: null },
    { _tag: 'Codex', model: null, effort: null, speed: null, webSearch: false },
  ],
});

const Then = Schema.TaggedUnion({
  Keep: {},
  Send: { chatId: ChatId, promptId: PromptId, computerId: ComputerId },
});

export const Setup = Schema.Struct({
  computerId: ComputerId,
  agentId: AgentId,
  settings: Settings,
});

const Prompt = Schema.Struct({
  computerId: ComputerId,
  chatId: ChatId,
  promptId: PromptId,
  text: Text,
  agentId: AgentId,
  settings: Settings,
  without: Schema.Array(AppId).annotate({ examples: [[], ['library']] }),
});

const NotSent = Schema.Struct({ ...Prompt.fields, why: Why });

const Unwritten = Schema.Struct({ noteId: NoteId, why: Why, words: Words });

const Notice = Schema.TaggedUnion({
  ThrownAway: {
    text: Schema.String,
    unwritten: Schema.NullOr(Unwritten),
  },
  Kept: {},
  CutOff: {},
});

const Said = { words: Words, draft: Words };

export const ComposerShape = Actor.define('Composer', {
  description:
    'What the User says next to the Assistant, in one chat or to start a new one: spoken, written down and sent, or typed. It keeps what is not sent yet while something else is shown, and says which agent, model and Apps it goes to',
  requires: [
    ConnectServer,
    Microphone,
    ...Replica.requires(
      KnownAgents,
      KnownChats,
      StartChat,
      SendToChat,
      ChangeChat,
      UseApp,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    computers: Schema.Array(Computer),
    apps: Schema.Array(YourApp),
    chatId: Schema.NullOr(Schema.String),
    isShown: Schema.Boolean,
    drawer: AssistantPlace.fields.drawer,
    hasMicrophone: Schema.Boolean,
  },
  model: {
    text: Schema.String,
    isTyping: Schema.Boolean,
    isUnfolded: Schema.Boolean,
    picked: Schema.NullOr(Setup),
    without: Schema.Array(AppId),
    unsent: Schema.Array(NotSent),
    notice: Schema.NullOr(Notice),
    refused: Schema.NullOr(Why),
  },
  state: {
    Still: {},
    Talking: { talkId: TalkId, ...Said, preparing: Preparing },
    Finishing: { talkId: TalkId, ...Said, next: Then },
    Unwritten: { ...Unwritten.fields, draft: Words },
    Rewriting: { ...Unwritten.fields, draft: Words },
  },
  message: {
    Went,
    TalkAsked: Schema.Struct({ talkId: TalkId }).annotate({
      title: 'Talk',
      description:
        'Starts to record, and writes down what is said after what is there already. Its id is a new one.',
    }),
    AcceptAsked: Schema.Struct({}).annotate({
      title: 'Accept what was said',
      description: 'Ends the recording, and keeps its words without sending.',
    }),
    DropAsked: Schema.Struct({}).annotate({
      title: 'Throw it away',
      description:
        'Ends the recording without keeping its words, until Undo brings them back.',
    }),
    UndoAsked: Schema.Struct({}).annotate({
      title: 'Undo',
      description: 'Brings back what was just thrown away.',
    }),
    WriteAsked: Schema.Struct({}).annotate({
      title: 'Write it down again',
      description:
        'Tries once more to write down a recording whose words could not be.',
    }),
    Typed: Schema.Struct({ text: Text }).annotate({
      title: 'Type',
      description: 'Makes this the text that is not sent yet.',
    }),
    TypingTurned: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Begin or stop typing',
      description:
        'Whether the User is in the field, which makes room to type.',
    }),
    Unfolded: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Show more of what was said',
      description:
        'Shows four lines of what was said instead of two, or two again.',
    }),
    SendAsked: Schema.Struct({ chatId: ChatId, promptId: PromptId }).annotate({
      title: 'Send',
      description:
        'Sends what was typed or said, and starts a chat with it when this is for a new one. While the agent works, it reads this at its next step. Its ids are new ones; an open chat ignores the first.',
    }),
    RetryAsked: Schema.Struct({ promptId: PromptId }).annotate({
      title: 'Try again',
      description: 'Sends something that could not be sent, once more.',
    }),
    UnsentDropped: Schema.Struct({ promptId: PromptId }).annotate({
      title: 'Don’t send it',
      description: 'Forgets something that could not be sent.',
    }),
    DrawerShown: Schema.Struct({
      drawer: AssistantPlace.fields.drawer,
    }).annotate({
      title: 'Open a drawer',
      description:
        'Shows the drawer with the model or the one with the Apps, or closes it.',
    }),
    SetupPicked: Setup.annotate({
      title: 'Choose the agent and model',
      description:
        'From now on what is sent goes to this agent, with this model, thinking and the rest. An open chat keeps its agent.',
    }),
    AppSwitched: Schema.Struct({
      app: AppId,
      isOn: Schema.Boolean,
    }).annotate({
      title: 'Let it use an App',
      description:
        'Says whether this chat, or the next new one, may use an App.',
    }),
    AllAppsSwitched: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Let it use all Apps, or none',
      description: 'Switches every App at once.',
    }),
    Heard: { ...Said, preparing: Preparing },
    Written: { words: Words, isCutOff: Schema.Boolean },
    NotWritten: Unwritten,
    NotHeard: { why: Why },
    MicrophoneTaken: {},
    Started: { promptId: PromptId },
    Sent: { promptId: PromptId },
    NotSent,
    Arrived: { promptId: PromptId },
    Changed: {},
    NotChanged: { why: Why },
    ChatLeft: {},
    NoticeGone: {
      which: Schema.Literals(['ThrownAway', 'Kept', 'CutOff', 'Refused']),
    },
  },
  emits: {
    Went,
    Sending: { chatId: ChatId, promptId: PromptId },
    Settled: { promptId: PromptId },
    ChatGone: { chatId: ChatId },
  },
  data: { agents: KnownAgents.data, chats: KnownChats.data },
});

export { ChatId, NotSent, Prompt };

export type Prompt = typeof Prompt.Type;
export type Unwritten = typeof Unwritten.Type;
export type Setup = typeof Setup.Type;
