import { Schema } from 'effect';
import { SessionSchema } from '@kestack/ai-toolkit/projection';
import { AppAbout } from '@kestack/connect-contracts/connect';
import {
  ChatAsk,
  ChatPrompt,
  ChatSeen,
  ChatSettings,
  When,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { NamedComputer } from '../../shared/index.ts';

const Id = Schema.String.annotate({ examples: ['todos', 'videos'] });
const Turn = Schema.Finite.annotate({ examples: [1, 2] });
const At = Schema.Finite.annotate({ examples: [1, 5] });
const Title = Schema.String.annotate({ examples: ['My todos'] });
const PromptId = Schema.String.annotate({ examples: ['first', 'second'] });

const App = Schema.String.annotate({ examples: ['todos', 'library'] });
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
  removedAt: Schema.NullOr(At),
  prompts: Schema.Array(ChatPrompt),
  begun: Schema.NullOr(ChatPrompt),
  session: Schema.NullOr(SessionSchema),
  problem: Schema.NullOr(Schema.String),
  without: Schema.Array(App),
});

const Keeping = Schema.Struct({
  turn: Schema.Finite,
  before: Schema.NullOr(Chat),
});

const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

const OneChat = { chatId: Schema.String };

const Prompt = { promptId: Schema.String, text: Schema.String };

export const AssistantShape = Actor.define('Assistant', {
  description:
    'The chats on this Computer: what each is called, the agent it stays with, its own settings, the Apps it does without, what was asked and not begun yet, how its agent is doing, and what it waits for the User to allow',
  requires: [AssistantData],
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
    RunDue: { chatId: Id, prompt: ChatPrompt },
    RunsDropped: { chatId: Id, scheduleId: Schema.String },
    RenameAsked: { chatId: Id, title: Title },
    RemoveAsked: { chatId: Id, at: At },
    RestoreAsked: { chatId: Id },
    PromptBegun: { chatId: Id, promptId: PromptId },
    SessionChanged: { chatId: Id, session: SessionSchema, at: At },
    ChangeAsked: { chatId: Id, settings: ChatSettings },
    UseAsked: { chatId: Id, app: App, isOn: Schema.Boolean },
    LeaveAsked: { asked: Asked, call: Call },
    CallDropped: { chatId: Id, askId: AskId, call: Call },
    Decided: {
      chatId: Id,
      askId: AskId,
      isYes: Schema.Boolean,
      when: Schema.NullOr(When),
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
        without: Schema.Array(Schema.String),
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
    use: {
      args: { ...OneChat, app: Schema.String, isOn: Schema.Boolean },
      result: Schema.Void,
      error: Refused,
    },
    without: {
      args: OneChat,
      result: Schema.Array(Schema.String),
      error: Refused,
    },
    mayDo: {
      args: {
        ...OneChat,
        app: Schema.String,
        computer: Schema.NullOr(Schema.String),
        question: Schema.String,
      },
      result: Schema.Boolean,
      error: Refused,
    },
    mayPlan: {
      args: { ...OneChat, what: Schema.String, when: When },
      result: Schema.NullOr(When),
      error: Refused,
    },
    mayAdd: {
      args: {
        ...OneChat,
        app: AppAbout,
        folder: Schema.String,
        isNew: Schema.Boolean,
      },
      result: Schema.Boolean,
      error: Refused,
    },
    decide: {
      args: {
        ...OneChat,
        askId: Schema.String,
        isYes: Schema.Boolean,
        when: Schema.NullOr(When),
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
    remove: { args: OneChat, result: Schema.Void, error: Refused },
    restore: { args: OneChat, result: Schema.Void, error: Refused },
  },
});

export type Ask = typeof Ask.Type;
export type Asked = typeof Asked.Type;
export type Chat = typeof Chat.Type;
