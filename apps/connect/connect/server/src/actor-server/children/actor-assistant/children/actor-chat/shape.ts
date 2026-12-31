import { Schema } from 'effect';
import { ReplySchema, SessionSchema } from '@kestack/ai-toolkit/projection';
import {
  ChatPrompt,
  ChatSettings,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AppKeys } from '../../../../../services/app-keys/contract/index.ts';
import { AssistantData } from '../../../../../services/assistant-data/contract/index.ts';
import { CodingAgents } from '../../../../../services/coding-agents/contract/index.ts';
import { NamedComputer } from '../../../../shared/index.ts';

const Input = { chatId: Schema.String, connect: Schema.String };

const PromptId = Schema.String.annotate({ examples: ['first', 'second'] });
const Request = Schema.String.annotate({ examples: ['color'] });
const Run = Schema.String.annotate({ examples: ['run-1'] });
const At = Schema.Finite.annotate({ examples: [1, 5] });
const Stops = Schema.Finite.annotate({ examples: [1, 2] });

export const ChatShape = Actor.define('Chat', {
  description:
    'One chat with its agent: hands it each prompt, stop and answer in turn, and keeps every word it says before anyone sees it',
  requires: [AppKeys, AssistantData, CodingAgents],
  input: Input,
  props: {
    computers: Schema.Array(NamedComputer),
    agentId: Schema.String,
    settings: ChatSettings,
    without: Schema.Array(Schema.String),
    prompts: Schema.Array(ChatPrompt),
    session: Schema.NullOr(SessionSchema),
  },
  model: {
    ...Input,
    begun: Schema.Array(Schema.String),
    prompted: Schema.NullOr(Schema.String),
    stops: Schema.Finite,
    stopped: Schema.Finite,
    replies: Schema.Array(
      Schema.Struct({ request: Schema.String, reply: ReplySchema }),
    ),
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: {},
    Prompted: { run: Run },
    Begun: { promptId: PromptId },
    SessionHeard: { session: SessionSchema, at: At },
    StopAsked: {},
    Stopped: { stops: Stops },
    AnswerAsked: { request: Request, reply: ReplySchema },
    Answered: { request: Request },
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
      result: Schema.Void,
    },
  },
});
