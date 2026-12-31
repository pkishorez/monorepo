import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FlowAt,
  FlowReport,
  FlowSpeed,
  ListedFlows,
} from '../../../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../../../services/kabuki-session/contract/index.ts';
import { Mark } from '../../../../shared/index.ts';

const partId = Schema.String.annotate({
  examples: ['opens', 'notes/writes', 'writing/saves'],
});

const flowId = Schema.String.annotate({
  examples: ['notes', 'notes/keeps-one'],
});

export const FlowsShape = Actor.define('Flows', {
  description:
    'Stories of what a person does with the app: made by picking what happens next, or opened ready made, then played',
  requires: [KabukiSession],
  props: { isCard: Schema.Boolean, listed: ListedFlows },
  model: {
    story: Schema.Array(Schema.String),
    speed: FlowSpeed,
    report: Schema.NullOr(FlowReport),
    refused: Schema.NullOr(Schema.String),
    open: Schema.NullOr(Schema.Number),
    folds: Schema.Record(Schema.String, Schema.Boolean),
    results: Schema.Record(Schema.String, FlowReport),
  },
  state: {
    Idle: {},
    Playing: { at: Schema.NullOr(FlowAt), isPaused: Schema.Boolean },
    Checking: { id: Schema.String, next: Schema.Array(Schema.String) },
  },
  message: {
    Added: Schema.Struct({ id: partId }).annotate({
      title: 'Go on with',
      description:
        'Adds an opening to an empty story, or the step that happens next',
    }),
    CutBack: Schema.Struct({
      to: Schema.Number.annotate({ examples: [0, 1, 2] }),
    }).annotate({
      title: 'Go back to a step',
      description:
        'Keeps this many parts of the story, its opening included; 0 starts over',
    }),
    FlowOpened: Schema.Struct({ id: flowId }).annotate({
      title: 'Open a flow',
      description: 'Makes the story that of a ready flow',
    }),
    StepTurned: Schema.Struct({
      at: Schema.NullOr(Schema.Number).annotate({ examples: [null, 1] }),
    }).annotate({
      title: 'Look into a step',
      description: 'Shows what one step of the story does, or shows none',
    }),
    Folded: Schema.Struct({ id: flowId, isOpen: Schema.Boolean }).annotate({
      title: 'Fold a group',
      description: 'Shows or hides the flows of a group',
    }),
    SpeedPicked: Schema.Struct({ speed: FlowSpeed }).annotate({
      title: 'Pick a speed',
      description:
        'How fast a story plays: 1 as it would really be, 2 twice as fast, or instant, without any wait',
    }),
    Played: Schema.Struct({}).annotate({
      title: 'Play the story',
      description: 'Opens the app anew on fresh Fakes and plays the story',
    }),
    Paused: Schema.Struct({}).annotate({
      title: 'Pause',
      description: 'Stops the time of the app where it is',
    }),
    Resumed: Schema.Struct({}).annotate({
      title: 'Go on',
      description: 'Lets the time of the app go on',
    }),
    Stopped: Schema.Struct({}).annotate({
      title: 'Stop',
      description: 'Stops playing, and leaves the app where it is',
    }),
    GroupPlayed: Schema.Struct({
      id: Schema.NullOr(flowId).annotate({ examples: [null, 'notes'] }),
    }).annotate({
      title: 'Check flows',
      description:
        'Plays one flow, all of a group, or with null every one, at once, and marks each',
    }),
    Reached: { at: FlowAt },
    Ended: { report: FlowReport },
    Refused: { why: Schema.String },
    Checked: { id: Schema.String, report: FlowReport },
    Widened: Schema.Struct({}).annotate({
      title: 'Show all of DevTools',
      description: 'Turns the card into the whole of DevTools',
    }),
  },
  emits: {
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
    Widened: {},
  },
});

export type PartMark = 'None' | 'Done' | 'Now' | 'Failed';

export interface ActRow {
  readonly says: string;
  readonly by: 'person' | 'outside' | 'time';
  readonly mark: PartMark;
}

export type Lane = 'Starts' | 'Runs' | 'Ends';

export interface PartRow {
  readonly id: string;
  readonly name: string;
  readonly mark: PartMark;
  readonly took: string | null;
  readonly why: string | null;
  readonly acts: ReadonlyArray<ActRow> | null;
  readonly lanes: ReadonlyArray<Lane | null>;
  readonly meanwhile: string | null;
}

export interface ChoiceRow {
  readonly id: string;
  readonly name: string;
  readonly length: string | null;
}

export type FlowMark = 'None' | 'Checking' | 'Passed' | 'Failed';

export interface FlowRow {
  readonly id: string;
  readonly name: string;
  readonly about: string | null;
  readonly depth: number;
  readonly isGroup: boolean;
  readonly isOpen: boolean;
  readonly count: number;
  readonly mark: FlowMark;
  readonly why: string | null;
}
