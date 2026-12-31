import { Schema } from 'effect';
import { ReplySchema } from '@kestack/ai-toolkit/projection';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { ShownCards } from '@kestack/connect-contracts/cards';
import {
  AddAskedApp,
  AgentSeen,
  CardPage,
  ChangeChat,
  ChatSeen,
  Computer,
  DecideAsk,
  MemorySeen,
  MessagesOfChat,
  ScheduleSeen,
  UseApp,
  When,
} from '../../../../../../../replica/index.ts';
import { CardFrames } from '../../../../../../../services/card-frames/contract/index.ts';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { Went, YourApp } from '../../../../shared/index.ts';
import {
  AppSwitched,
  ForgetAsked,
  NewPrompt,
  NotSent,
  Removed,
  ScheduleChangeAsked,
  ScheduleRemoveAsked,
  Settings,
  UndoAsked,
  Why,
} from '../../shape.ts';

const Request = Schema.String.annotate({ examples: ['which-color'] });

const OnePrompt = { promptId: NewPrompt.fields.promptId };

const Title = Schema.String.annotate({ examples: ['My todos'] });

const OneCard = Schema.String.annotate({ examples: ['a-call'] });

export const ChatShape = Actor.define('Chat', {
  description:
    'One chat with the Assistant, open: what was said, what its agent is doing, and what it asks',
  requires: [
    Cloud,
    ConnectServer,
    CardFrames,
    ...Replica.requires(
      MessagesOfChat,
      CardPage,
      ChangeChat,
      UseApp,
      DecideAsk,
      AddAskedApp,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    computers: Schema.Array(Computer),
    apps: Schema.Array(YourApp),
    chatId: Schema.String,
    chat: Schema.NullOr(ChatSeen),
    agent: Schema.NullOr(AgentSeen),
    isUses: Schema.Boolean,
    hasAgents: Schema.Boolean,
    isComing: Schema.Boolean,
    unsent: Schema.Array(NotSent),
    refused: Schema.NullOr(Why),
    schedules: Schema.NullOr(Schema.Array(ScheduleSeen)),
    memories: Schema.NullOr(Schema.Array(MemorySeen)),
    removed: Schema.NullOr(Removed),
  },
  model: {
    pinned: Schema.NullOr(Schema.String),
    refused: Schema.NullOr(Why),
    answered: Schema.Array(Schema.String),
    enlarged: Schema.NullOr(Schema.String),
    cards: Schema.Record(
      Schema.String,
      Schema.Struct({
        height: Schema.Finite,
        shown: Schema.NullOr(ShownCards),
      }),
    ),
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
    SettingsChosen: Schema.Struct({ settings: Settings }).annotate({
      title: 'Change the settings of this chat',
      description:
        'Gives this chat another model, thinking or the rest, from its next message on.',
    }),
    AppSwitched: AppSwitched.annotate({
      title: 'Choose the Apps of this chat',
      description:
        'Says whether this chat uses an App, from its next message on. One switched off is hidden from its agent.',
    }),
    DecideAsked: Schema.Struct({
      askId: Schema.String.annotate({ examples: ['delete todos'] }),
      isYes: Schema.Boolean,
      when: Schema.NullOr(When).annotate({
        examples: [null, { _tag: 'Once', day: '2027-01-02', time: '09:00' }],
      }),
    }).annotate({
      title: 'Allow or refuse',
      description:
        'Says yes or no to what the chat waits for: to delete something, to add an App, or to schedule something, then perhaps at another time.',
    }),
    RenameAsked: Schema.Struct({ title: Title }).annotate({
      title: 'Rename this chat',
      description: 'Gives this chat another name.',
    }),
    RemoveAsked: Schema.Struct({}).annotate({
      title: 'Remove this chat',
      description: 'Takes this chat off the list, until Undo puts it back.',
    }),
    ScheduleChangeAsked,
    ScheduleRemoveAsked,
    ForgetAsked,
    UndoAsked,
    CardEnlarged: Schema.Struct({ card: OneCard }).annotate({
      title: 'Show a card in full',
      description: 'Opens one card of this chat over it, as it is now.',
    }),
    CardClosed: Schema.Struct({}).annotate({
      title: 'Close the card',
      description: 'Goes back to the chat from a card shown in full.',
    }),
    CardSized: {
      card: OneCard,
      height: Schema.Number.annotate({ examples: [104] }),
    },
    CardRead: {
      card: OneCard,
      shown: ShownCards.annotate({
        examples: [{ collection: 'Todos', cards: [], rows: [] }],
      }),
    },
    Stopped: {},
    NotStopped: { why: Why },
    Changed: {},
    NotChanged: { why: Why },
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
    ScheduleChanged: ScheduleChangeAsked.fields,
    ScheduleRemoved: ScheduleRemoveAsked.fields,
    Forgotten: ForgetAsked.fields,
    Undone: {},
  },
  data: { messages: MessagesOfChat.data },
});
