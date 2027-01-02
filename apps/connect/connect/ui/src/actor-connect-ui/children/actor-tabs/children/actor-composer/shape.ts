import { Schema } from 'effect';
import { Word } from '@kestack/plugin-voice';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddAskedApp,
  AnswerAsk,
  ChangeChat,
  ChatSettings,
  Computer,
  DecideAsk,
  KnownAgents,
  KnownChats,
  FilesToSend,
  KnownFavourites,
  KnownFilesToSend,
  KnownMessagesToSend,
  KnownUploadProgress,
  MessagesToSend,
  RemoveFavourite,
  RemoveUpload,
  SaveFavourite,
  SendToChat,
  StartChat,
  UseApps,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { Microphone } from '../../../../capabilities/microphone/contract/index.ts';
import { Account, Connections, TalkId } from '../../../../shared/index.ts';
import { FileBytes } from '../../capabilities/file-bytes/contract/index.ts';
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

const AgentId = Schema.String.annotate({ examples: ['claude', 'openai'] });

const NoteId = Schema.String.annotate({ examples: ['a-note'] });

const Settings = ChatSettings.annotate({
  examples: [
    { model: 'opus', effort: 'high', speed: null },
    { model: null, effort: null, speed: null },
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

export const Without = Schema.Array(Schema.String).annotate({
  examples: [[], ['todos']],
});

const Prompt = Schema.Struct({
  computerId: ComputerId,
  chatId: ChatId,
  promptId: PromptId,
  text: Text,
  agentId: AgentId,
  settings: Settings,
  without: Without,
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
  NotStarted: { why: Why },
});

const FileId = Schema.String.annotate({ examples: ['a-file'] });

const Said = { words: Words, draft: Words };

export const ComposerShape = Actor.define('Composer', {
  description:
    'What the User says next to the Assistant, in one chat or to start a new one: spoken, written down and sent, or typed. What the agent of the chat asks takes its place until it is answered. It keeps what is not sent yet while something else is shown, and says which account and model it goes to',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    FileBytes,
    Microphone,
    ...Replica.requires(
      KnownAgents,
      KnownChats,
      StartChat,
      SendToChat,
      ChangeChat,
      UseApps,
      AnswerAsk,
      DecideAsk,
      AddAskedApp,
      KnownFavourites,
      SaveFavourite,
      RemoveFavourite,
      KnownFilesToSend,
      FilesToSend,
      KnownMessagesToSend,
      KnownUploadProgress,
      MessagesToSend,
      RemoveUpload,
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
    without: Without,
    notice: Schema.NullOr(Notice),
    refused: Schema.NullOr(Why),
    saving: Schema.NullOr(PromptId),
  },
  state: {
    Still: {},
    Starting: { talkId: TalkId },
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
        'Starts the microphone, then records, and writes down what is said after what is there already. Its id is a new one.',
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
    FilesAdded: Schema.Struct({
      files: Schema.Array(
        Schema.Struct({ fileId: FileId, file: Schema.File }),
      ).annotate({ examples: [[]] }),
      hasFolders: Schema.Boolean,
    }).annotate({
      title: 'Add files',
      description:
        'Adds files to what is not sent yet, and starts to upload them. Their ids are new ones.',
    }),
    FileRemoved: Schema.Struct({ fileId: FileId }).annotate({
      title: 'Remove a file',
      description: 'Takes a file off what is not sent yet.',
    }),
    FileTried: Schema.Struct({ fileId: FileId }).annotate({
      title: 'Try a file again',
      description: 'Goes on with a file whose upload was refused.',
    }),
    FileFound: Schema.Struct({
      fileId: FileId,
      file: Schema.NullOr(Schema.File).annotate({ examples: [null] }),
    }).annotate({
      title: 'Choose a file again',
      description:
        'Gives back a file that this device no longer has, to go on where it stopped.',
    }),
    FilesDone: {},
    FilesRefused: { why: Why },
    TakenBack: { text: Text },
    DrawerShown: Schema.Struct({
      drawer: AssistantPlace.fields.drawer,
    }).annotate({
      title: 'Open the drawer',
      description:
        'Shows the drawer with the model, or the Apps in it, or closes it.',
    }),
    SetupPicked: Setup.annotate({
      title: 'Choose the account and model',
      description:
        'From now on what is sent goes to this account, with this model, thinking and speed. An open chat keeps its account.',
    }),
    AppsPicked: Schema.Struct({ without: Without }).annotate({
      title: 'Choose the Apps',
      description:
        'From the next message on the Assistant may use every App in this chat but these.',
    }),
    MicrophoneStarted: {},
    Heard: { ...Said, preparing: Preparing },
    Written: { words: Words, isCutOff: Schema.Boolean },
    NotWritten: Unwritten,
    NotHeard: { why: Why },
    MicrophoneTaken: {},
    Started: { promptId: PromptId },
    Sent: { promptId: PromptId },
    NotSent,
    Changed: {},
    NotChanged: { why: Why },
    TalkEnded: {},
    NoticeGone: {
      which: Schema.Literals([
        'ThrownAway',
        'Kept',
        'CutOff',
        'NotStarted',
        'Refused',
      ]),
    },
  },
  emits: {
    Went,
    Sending: { chatId: ChatId, promptId: PromptId },
    Settled: { promptId: PromptId },
    ChatGone: { chatId: ChatId },
  },
  data: {
    agents: KnownAgents.data,
    chats: KnownChats.data,
    favourites: KnownFavourites.data,
    files: KnownFilesToSend.data,
    messages: KnownMessagesToSend.data,
    progress: KnownUploadProgress.data,
  },
});

export { ChatId, Preparing, Prompt, Why, Words };

export type Prompt = typeof Prompt.Type;
export type Unwritten = typeof Unwritten.Type;
export type Setup = typeof Setup.Type;
