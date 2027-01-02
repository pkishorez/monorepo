import { Schema } from 'effect';
import { ReplySchema } from '@kestack/ai-toolkit/projection';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { ShownCards } from '@kestack/connect-contracts/cards';
import { ChatLink } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  AddAskedApp,
  AgentSeen,
  CardPage,
  ChatSeen,
  Computer,
  DecideAsk,
  FilesToSend,
  KnownFilesToSend,
  KnownUploadProgress,
  MemorySeen,
  MessagesOfChat,
  MessagesToSend,
  RemoveUpload,
  ScheduleSeen,
  When,
} from '../../../../../../../replica/index.ts';
import { CardFrames } from '../../../../../../../services/card-frames/contract/index.ts';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { FileBytes } from '../../../../capabilities/file-bytes/contract/index.ts';
import { Went, YourApp } from '../../../../shared/index.ts';
import { Unsent } from '../../shared/index.ts';
import {
  ForgetAsked,
  Removed,
  ScheduleChangeAsked,
  ScheduleRemoveAsked,
  UndoAsked,
  Why,
} from '../../shape.ts';

const Request = Schema.String.annotate({ examples: ['which-color'] });

const PromptId = Schema.String.annotate({ examples: ['first', 'second'] });

const ChangeId = Schema.String.annotate({ examples: ['a-change'] });

const Title = Schema.String.annotate({ examples: ['My todos'] });

const OneCard = Schema.String.annotate({ examples: ['a-call'] });

const CardPlace = Schema.String.annotate({
  examples: ['small card a-call in a-chat'],
});

const ShownPath = Schema.String.annotate({ examples: ['~/garden.png'] });

const A_LINK = {
  address: 'https://ada-mini.test/garden.png',
  until: 100,
  name: 'garden.png',
  mediaType: 'image/png',
  bytes: 10,
} as const;

const LinkAddress = Schema.String.annotate({ examples: [A_LINK.address] });

export const ChatShape = Actor.define('Chat', {
  description:
    'One chat with the Assistant, open: what was said, what its agent is doing, and what it asks',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    CardFrames,
    FileBytes,
    ...Replica.requires(
      MessagesOfChat,
      CardPage,
      DecideAsk,
      AddAskedApp,
      KnownFilesToSend,
      FilesToSend,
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
    chatId: Schema.String,
    agents: Schema.Array(Schema.String),
    chat: Schema.NullOr(ChatSeen),
    agent: Schema.NullOr(AgentSeen),
    sending: Schema.NullOr(PromptId),
    isComing: Schema.Boolean,
    hasStarted: Schema.Boolean,
    unsent: Schema.Array(Unsent),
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
    whyOpen: Schema.NullOr(Schema.String),
    placed: Schema.Array(Schema.String),
    cards: Schema.Record(
      Schema.String,
      Schema.Struct({
        height: Schema.NullOr(Schema.Finite),
        shown: Schema.NullOr(ShownCards),
      }),
    ),
    files: Schema.Record(
      Schema.String,
      Schema.Struct({
        link: Schema.NullOr(ChatLink),
        askedWith: Schema.NullOr(Schema.String),
        failures: Schema.Finite,
      }),
    ),
  },
  state: { Still: {}, Stopping: {} },
  message: {
    Went,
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
    WhyOpened: Schema.Struct({ changeId: ChangeId }).annotate({
      title: 'See why it is not sent',
      description: 'Opens the drawer about a message that was not sent.',
    }),
    WhyClosed: Schema.Struct({}).annotate({
      title: 'Close it',
      description: 'Closes that drawer, and keeps the message.',
    }),
    TryAgainAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Sends the message that is open once more.',
    }),
    DiscardAsked: Schema.Struct({}).annotate({
      title: 'Discard',
      description:
        'Forgets the message that is open, and the chat with it when it never started.',
    }),
    TakeBackAsked: Schema.Struct({ promptId: PromptId }).annotate({
      title: 'Cancel a message',
      description:
        'Takes back a message that waits for its files: its words and files are in the field again.',
    }),
    FilesTriedAgain: Schema.Struct({ promptId: PromptId }).annotate({
      title: 'Try its files again',
      description: 'Goes on with the files of a message whose upload stopped.',
    }),
    FileFound: Schema.Struct({
      fileId: Schema.String.annotate({ examples: ['a-file'] }),
      file: Schema.NullOr(Schema.File).annotate({ examples: [null] }),
    }).annotate({
      title: 'Choose a file again',
      description:
        'Gives back a file of a waiting message that this device no longer has.',
    }),
    CardEnlarged: Schema.Struct({ card: OneCard }).annotate({
      title: 'Show a card in full',
      description: 'Opens one card of this chat over it, as it is now.',
    }),
    CardClosed: Schema.Struct({}).annotate({
      title: 'Close the card',
      description: 'Goes back to the chat from a card shown in full.',
    }),
    CardPlaced: { place: CardPlace },
    CardGone: { place: CardPlace },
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
    LinkWanted: { of: ShownPath },
    Linked: {
      askedWith: Schema.String.annotate({ examples: ['one'] }),
      of: Schema.Array(Schema.String).annotate({
        examples: [['~/garden.png']],
      }),
      links: Schema.Array(Schema.NullOr(ChatLink)).annotate({
        examples: [[null], [A_LINK]],
      }),
    },
    LinkLoaded: { of: ShownPath, address: LinkAddress },
    LinkFailed: { of: ShownPath, address: LinkAddress },
    LinksEnded: { until: Schema.Number.annotate({ examples: [1, 100] }) },
    Sent: { promptId: PromptId },
    Stopped: {},
    NotStopped: { why: Why },
    Changed: {},
    NotChanged: { why: Why },
    Answered: {},
    NotAnswered: { request: Request, why: Why },
  },
  emits: {
    Went,
    Renamed: { title: Title },
    Removed: {},
    Gone: {},
    ScheduleChanged: ScheduleChangeAsked.fields,
    ScheduleRemoved: ScheduleRemoveAsked.fields,
    Forgotten: ForgetAsked.fields,
    Undone: {},
  },
  data: {
    messages: MessagesOfChat.data,
    files: KnownFilesToSend.data,
    progress: KnownUploadProgress.data,
  },
});
