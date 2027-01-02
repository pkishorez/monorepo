import { Schema } from 'effect';
import { Word } from '@kestack/plugin-voice';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddAskedApp,
  AnswerAsk,
  ChatSeen,
  Computer,
  DecideAsk,
} from '../../../../../../../replica/index.ts';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Microphone } from '../../../../../../capabilities/microphone/contract/index.ts';
import {
  Account,
  Connections,
  TalkId,
} from '../../../../../../shared/index.ts';
import { YourApp } from '../../../../shared/index.ts';

const AskId = Schema.String.annotate({ examples: ['trip', 'delete-todos'] });

const ItemId = Schema.String.annotate({ examples: ['when', 'where'] });

const ChoiceId = Schema.String.annotate({ examples: ['first', 'second'] });

const Words = Schema.Array(Word).annotate({
  examples: [[], [{ text: 'Hello', atMs: 0, endMs: 300 }]],
});

const Preparing = Schema.NullOr(Schema.Number).annotate({
  examples: [null, 0.5],
});

const Why = Schema.String.annotate({
  examples: ['The disk of this Computer is full'],
});

const Picks = Schema.Struct({
  choices: Schema.Array(Schema.String),
  text: Schema.String,
});

const Draft = Schema.Struct({
  at: Schema.NullOr(Schema.String),
  picks: Schema.Record(Schema.String, Picks),
});

const Item = { askId: AskId, itemId: ItemId };

const Said = { ...Item, talkId: TalkId, words: Words, draft: Words };

export const AsksShape = Actor.define('Asks', {
  description:
    'What the agent of one chat waits for the User to say, in place of the message box: its questions, one at a time, or a yes or no to delete something or to add an App. It keeps what is answered so far until all of it is sent',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    Microphone,
    ...Replica.requires(AnswerAsk, DecideAsk, AddAskedApp),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    apps: Schema.Array(YourApp),
    chatId: Schema.String,
    title: Schema.String,
    asks: ChatSeen.fields.asks,
    isShown: Schema.Boolean,
    hasMicrophone: Schema.Boolean,
  },
  model: {
    drafts: Schema.Record(Schema.String, Draft),
    small: Schema.NullOr(AskId),
    refused: Schema.NullOr(Why),
  },
  state: {
    Still: {},
    Starting: { ...Item, talkId: TalkId },
    Talking: { ...Said, preparing: Preparing },
    Finishing: Said,
    Stopping: {},
  },
  message: {
    QuestionShown: Schema.Struct(Item).annotate({
      title: 'Show a question',
      description:
        'Goes to one of the questions asked together, answered or not.',
    }),
    Picked: Schema.Struct({ ...Item, choiceId: ChoiceId }).annotate({
      title: 'Pick an answer',
      description:
        'Picks this choice, in place of any other when only one may be picked. Where several may be, it picks it or takes it back.',
    }),
    Typed: Schema.Struct({
      ...Item,
      text: Schema.String.annotate({ examples: ['', 'Somewhere quiet'] }),
    }).annotate({
      title: 'Answer in words',
      description:
        'Makes this the answer in the User’s own words, in place of a choice when only one may be picked.',
    }),
    SizeTurned: Schema.Struct({
      askId: AskId,
      isSmall: Schema.Boolean,
    }).annotate({
      title: 'Make it small, or open it',
      description:
        'Makes what is asked one line, to read the chat behind it, or opens it again. Its answers are kept.',
    }),
    AnswerAsked: Schema.Struct({ askId: AskId }).annotate({
      title: 'Send the answers',
      description:
        'Sends what is answered, and leaves out the rest. With nothing answered, all of it is skipped.',
    }),
    DecideAsked: Schema.Struct({
      askId: AskId,
      isYes: Schema.Boolean,
    }).annotate({
      title: 'Allow or refuse',
      description:
        'Says yes or no to what the chat waits for: to delete something, or to add an App.',
    }),
    StopAsked: Schema.Struct({}).annotate({
      title: 'Stop',
      description: 'Stops the agent, in place of an answer.',
    }),
    TalkAsked: Schema.Struct({ ...Item, talkId: TalkId }).annotate({
      title: 'Answer by talking',
      description:
        'Starts the microphone, and writes down the answer to this question. Its id is a new one.',
    }),
    AcceptAsked: Schema.Struct({}).annotate({
      title: 'Accept what was said',
      description: 'Ends the recording, and keeps its words as the answer.',
    }),
    DropAsked: Schema.Struct({}).annotate({
      title: 'Throw it away',
      description: 'Ends the recording without keeping its words.',
    }),
    MicrophoneStarted: {},
    Heard: { words: Words, draft: Words, preparing: Preparing },
    Written: { words: Words },
    NotWritten: { why: Why, words: Words },
    NotHeard: { why: Why },
    MicrophoneTaken: {},
    TalkEnded: {},
    Changed: {},
    NotChanged: { why: Why },
    Stopped: {},
    NotStopped: { why: Why },
  },
});

export type Draft = typeof Draft.Type;
export type Picks = typeof Picks.Type;
