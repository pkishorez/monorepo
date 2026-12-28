import { Schema } from 'effect';
import { ReplySchema } from '@kestack/ai-toolkit/projection';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChatSeen,
  Computer,
  MessagesOfChat,
} from '../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { Went } from '../../../../shared/index.ts';
import { NewPrompt, NotSent, Why } from '../../shape.ts';

const Request = Schema.String.annotate({ examples: ['which-color'] });

const OnePrompt = { promptId: NewPrompt.fields.promptId };

const Title = Schema.String.annotate({ examples: ['My todos'] });

export const ChatShape = Actor.define('Chat', {
  description:
    'One chat with the Assistant, open: what was said, what its agent is doing, and what it asks',
  requires: [ConnectServer, ...Replica.requires(MessagesOfChat)],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    chatId: Schema.String,
    chat: Schema.NullOr(ChatSeen),
    agent: Schema.NullOr(Schema.String),
    hasAgents: Schema.Boolean,
    isComing: Schema.Boolean,
    unsent: Schema.Array(NotSent),
    refused: Schema.NullOr(Why),
  },
  model: {
    pinned: Schema.NullOr(Schema.String),
    refused: Schema.NullOr(Why),
    answered: Schema.Array(Schema.String),
  },
  state: { Still: {}, Stopping: {} },
  message: {
    Went,
    SendAsked: Schema.Struct(NewPrompt.fields).annotate({
      title: 'Send',
      description: 'Says something more in this chat. Its id is a new one.',
    }),
    RetryAsked: Schema.Struct(OnePrompt).annotate({
      title: 'Try again',
      description: 'Sends what could not be sent, once more.',
    }),
    DropAsked: Schema.Struct(OnePrompt).annotate({
      title: 'Don’t send it',
      description: 'Forgets something that could not be sent.',
    }),
    StopAsked: Schema.Struct({}).annotate({
      title: 'Stop',
      description: 'Stops what the agent is doing in this chat.',
    }),
    AnswerAsked: Schema.Struct({
      request: Request,
      reply: ReplySchema.annotate({
        examples: [null, { color: { choices: ['red'] } }],
      }),
    }).annotate({
      title: 'Answer',
      description:
        'Answers what the agent asked: for each thing asked, the choices picked and any words, or null to skip it all.',
    }),
    RenameAsked: Schema.Struct({ title: Title }).annotate({
      title: 'Rename this chat',
      description: 'Gives this chat another name.',
    }),
    RemoveAsked: Schema.Struct({}).annotate({
      title: 'Remove this chat',
      description: 'Takes this chat off the list, until Undo puts it back.',
    }),
    Stopped: {},
    NotStopped: { why: Why },
    Answered: {},
    NotAnswered: { request: Request, why: Why },
  },
  emits: {
    Went,
    Said: NewPrompt.fields,
    Retried: OnePrompt,
    Dropped: OnePrompt,
    Renamed: { title: Title },
    Removed: {},
  },
  data: { messages: MessagesOfChat.data },
});
