import { Schema } from 'effect';
import { SessionSchema } from '@kestack/ai-toolkit/projection';
import {
  ChatAsk,
  ChatFile,
  ChatPrompt,
  ChatSeen,
  ChatSettings,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { UploadFiles } from '../../../services/upload-files/contract/index.ts';
import { NamedComputer } from '../../shared/index.ts';

const Without = Schema.Array(Schema.String);

const Id = Schema.String.annotate({ examples: ['todos', 'videos'] });
const Turn = Schema.Finite.annotate({ examples: [1, 2] });
const At = Schema.Finite.annotate({ examples: [1, 5] });
const Title = Schema.String.annotate({ examples: ['My todos'] });
const PromptId = Schema.String.annotate({ examples: ['first', 'second'] });

const AskId = Schema.String.annotate({ examples: ['delete todos'] });

const Input = { connect: Schema.String };

const Call = Schema.String.annotate({ examples: ['one', 'two'] });

const Asked = Schema.Struct({ chatId: Id, ask: ChatAsk });

const Ask = Schema.Struct({
  ...Asked.fields,
  calls: Schema.Array(Call),
  answer: Schema.NullOr(Schema.Boolean),
});

const Chat = Schema.Struct({
  chatId: Id,
  list: Schema.Literal('all'),
  title: Title,
  agentId: Schema.String,
  settings: ChatSettings,
  startedAt: At,
  saidAt: At,
  archivedAt: Schema.NullOr(At),
  removedAt: Schema.NullOr(At),
  prompts: Schema.Array(ChatPrompt),
  begun: Schema.NullOr(ChatPrompt),
  session: Schema.NullOr(SessionSchema),
  problem: Schema.NullOr(Schema.String),
  without: Without,
});

const Keeping = Schema.Struct({
  turn: Schema.Finite,
  before: Schema.NullOr(Chat),
});

const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

const OneChat = { chatId: Schema.String };

const Prompt = {
  promptId: Schema.String,
  text: Schema.String,
  files: Schema.Array(ChatFile),
};

export const AssistantShape = Actor.define('Assistant', {
  description:
    'The chats on this Computer: what each is called, the agent it stays with, its own settings, what was asked and not begun yet, how its agent is doing, and what it waits for the User to allow',
  requires: [AssistantData, UploadFiles],
  input: Input,
  props: { computers: Schema.Array(NamedComputer) },
  model: {
    ...Input,
    chats: Schema.Array(Chat),
    latest: Schema.Array(Schema.String),
    asks: Schema.Array(Ask),
    keeping: Schema.Record(Schema.String, Keeping),
    refused: Schema.Record(Schema.String, Schema.String),
    turn: Schema.Finite,
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: { chats: Schema.Array(Chat) },
    StartAsked: { chat: Chat },
    SendAsked: { chatId: Id, prompt: ChatPrompt },
    RenameAsked: { chatId: Id, title: Title },
    ArchiveAsked: { chatId: Id, at: At },
    UnarchiveAsked: { chatId: Id },
    RemoveAsked: { chatId: Id, at: At },
    RestoreAsked: { chatId: Id },
    PromptBegun: { chatId: Id, promptId: PromptId },
    SessionChanged: { chatId: Id, session: SessionSchema, at: At },
    ChangeAsked: { chatId: Id, settings: ChatSettings },
    UseAppsAsked: { chatId: Id, without: Without },
    LeaveAsked: { asked: Asked, call: Call },
    CallDropped: { chatId: Id, askId: AskId, call: Call },
    Decided: {
      chatId: Id,
      askId: AskId,
      isYes: Schema.Boolean,
    },
    ChatBroke: { chatId: Id, why: Schema.String },
    Kept: { chatId: Id, turn: Turn },
    NotKept: { chatId: Id, turn: Turn, why: Schema.String },
  },
  operations: {
    chats: { args: {}, stream: Schema.Array(ChatSeen) },
    start: {
      args: {
        ...OneChat,
        agentId: Schema.String,
        settings: ChatSettings,
        without: Without,
        ...Prompt,
      },
      result: Schema.Void,
      error: Refused,
    },
    send: {
      args: { ...OneChat, ...Prompt },
      result: Schema.Void,
      error: Refused,
    },
    change: {
      args: { ...OneChat, settings: ChatSettings },
      result: Schema.Void,
      error: Refused,
    },
    useApps: {
      args: { ...OneChat, without: Without },
      result: Schema.Void,
      error: Refused,
    },
    without: { args: OneChat, result: Without, error: Refused },
    ask: {
      args: Asked.fields,
      result: Schema.Boolean,
      error: Refused,
    },
    decide: {
      args: {
        ...OneChat,
        askId: Schema.String,
        isYes: Schema.Boolean,
      },
      result: Schema.Void,
      error: Refused,
    },
    settled: { args: OneChat, result: Schema.Void, error: Refused },
    rename: {
      args: { ...OneChat, title: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
    archive: { args: OneChat, result: Schema.Void, error: Refused },
    unarchive: { args: OneChat, result: Schema.Void, error: Refused },
    remove: { args: OneChat, result: Schema.Void, error: Refused },
    restore: { args: OneChat, result: Schema.Void, error: Refused },
  },
});

export type Ask = typeof Ask.Type;
export type Asked = typeof Asked.Type;
export type Chat = typeof Chat.Type;
