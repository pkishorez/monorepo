import { Schema } from 'effect';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import { ReplySchema, SessionSchema } from '@kestack/ai-toolkit/projection';
import {
  ChatPrompt,
  ChatSettings,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AppKeys } from '../../../../../services/app-keys/contract/index.ts';
import { AssistantData } from '../../../../../services/assistant-data/contract/index.ts';
import { Folders } from '../../../../../services/folders/contract/index.ts';
import { UploadFiles } from '../../../../../services/upload-files/contract/index.ts';
import { NamedComputer } from '../../../../shared/index.ts';

const Input = { chatId: Schema.String, connect: Schema.String };

const PromptId = Schema.String.annotate({ examples: ['first', 'second'] });
const Request = Schema.String.annotate({ examples: ['color'] });
const At = Schema.Finite.annotate({ examples: [1, 5] });
const Stops = Schema.Finite.annotate({ examples: [1, 2] });

export const ChatShape = Actor.define('Chat', {
  description:
    'One chat with its agent: hands it each prompt, stop and answer in turn, ends all it does once archived, and keeps every word it says before anyone sees it',
  requires: [Accounts, AppKeys, AssistantData, Folders, UploadFiles],
  input: Input,
  props: {
    computers: Schema.Array(NamedComputer),
    agentId: Schema.String,
    settings: ChatSettings,
    prompts: Schema.Array(ChatPrompt),
    session: Schema.NullOr(SessionSchema),
    isArchived: Schema.Boolean,
  },
  model: {
    ...Input,
    begun: Schema.Array(Schema.String),
    handed: Schema.Array(Schema.String),
    stops: Schema.Finite,
    stopped: Schema.Finite,
    replies: Schema.Array(
      Schema.Struct({ request: Schema.String, reply: ReplySchema }),
    ),
    taken: Schema.Array(Schema.String),
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: {},
    Handed: { promptId: PromptId },
    Taken: {},
    Begun: { promptId: PromptId },
    SessionHeard: { session: SessionSchema, at: At },
    StopAsked: {},
    Stopped: { stops: Stops },
    AnswerAsked: { request: Request, reply: ReplySchema },
    Answered: { request: Request, isTaken: Schema.Boolean },
    TalkBroke: { why: Schema.String },
  },
  emits: {
    PromptBegun: { promptId: Schema.String },
    SessionChanged: { session: SessionSchema, at: Schema.Finite },
    Broke: { why: Schema.String },
  },
  operations: {
    stop: { result: Schema.Void },
    answer: {
      args: { request: Schema.String, reply: ReplySchema },
      result: Schema.Boolean,
    },
  },
});
