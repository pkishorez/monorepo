import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FlowAt,
  FlowReport,
  FlowSpeed,
  ListedFlows,
  NotedFlows,
} from '../../../server/rpc/session/contract/index.ts';
import { FlowNotes } from '../../../services/flow-notes/contract/index.ts';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import { Mark } from '../../shared/index.ts';

const partId = Schema.String.annotate({
  examples: ['opens', 'notes/writes', 'writing/saves'],
});

const flowId = Schema.String.annotate({
  examples: ['notes', 'notes/keeps-one'],
});

export const FlowsShape = Actor.define('Flows', {
  description:
    'What a person does with the app, step by step: picked and played, those an agent changed first, or put together from the steps there are',
  requires: [KabukiSession, FlowNotes],
  props: { isCard: Schema.Boolean },
  model: {
    listed: Schema.NullOr(ListedFlows),
    notes: NotedFlows,
    seen: Schema.Array(Schema.String),
    isOwn: Schema.Boolean,
    story: Schema.Array(Schema.String),
    speed: FlowSpeed,
    hasSound: Schema.Boolean,
    report: Schema.NullOr(FlowReport),
    isAdding: Schema.Boolean,
    isSpread: Schema.Boolean,
    folds: Schema.Record(Schema.String, Schema.Boolean),
    results: Schema.Record(Schema.String, FlowReport),
  },
  state: {
    Idle: {},
    Playing: {
      run: Schema.Number,
      from: Schema.Number,
      at: Schema.NullOr(FlowAt),
      isPaused: Schema.Boolean,
    },
    Checking: { id: Schema.String, next: Schema.Array(Schema.String) },
  },
  message: {
    FlowsListed: { listed: ListedFlows },
    NotesRead: { notes: NotedFlows, seen: Schema.Array(Schema.String) },
    Added: Schema.Struct({ id: partId }).annotate({
      title: 'Add a step',
      description:
        'Adds how the app opens to an empty flow, or the step that happens next',
    }),
    AddingTurned: Schema.Struct({ isAdding: Schema.Boolean }).annotate({
      title: 'Show what may come next',
      description:
        'Shows or hides the steps that may be added; with no flow open it begins a new one',
    }),
    Left: Schema.Struct({}).annotate({
      title: 'Back to the flows',
      description: 'Closes the flow, and shows the list of them',
    }),
    FlowOpened: Schema.Struct({ id: flowId }).annotate({
      title: 'Play a flow',
      description:
        'Opens the app anew on fresh Fakes and plays this flow; one that just failed shows where, and why',
    }),
    Ticked: Schema.Struct({ id: flowId, isSeen: Schema.Boolean }).annotate({
      title: 'Tick a changed flow off',
      description:
        'Says that the person has checked a flow an agent changed, or has not; kept on this device until other flows are flagged',
    }),
    Folded: Schema.Struct({ id: flowId, isOpen: Schema.Boolean }).annotate({
      title: 'Fold a group',
      description:
        'Shows or hides the flows of a group, or the steps that may be added from it',
    }),
    Spread: Schema.Struct({ isSpread: Schema.Boolean }).annotate({
      title: 'Show all steps',
      description:
        'While a flow plays on the card: all its steps, or only the one it is at, so the app behind it shows',
    }),
    SpeedPicked: Schema.Struct({ speed: FlowSpeed }).annotate({
      title: 'Pick a speed',
      description:
        'How fast a flow plays: 1 as it would really be, 2 twice as fast, or instant, without any wait',
    }),
    SoundTurned: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Turn sounds on or off',
      description:
        'Whether clicks and typing are heard while a flow plays; kept on this device',
    }),
    Played: Schema.Struct({}).annotate({
      title: 'Play the flow',
      description: 'Opens the app anew on fresh Fakes and plays the flow',
    }),
    Sought: Schema.Struct({
      to: Schema.Number.annotate({ examples: [0, 1, 2] }),
    }).annotate({
      title: 'Go to a step',
      description:
        'Opens the app anew, gets to where this step begins at once, and plays on from there; paused, it stands still there',
    }),
    Paused: Schema.Struct({}).annotate({
      title: 'Pause',
      description: 'Stops the time of the app where it is',
    }),
    Resumed: Schema.Struct({}).annotate({
      title: 'Resume',
      description: 'Lets the time of the app go on',
    }),
    Stopped: Schema.Struct({}).annotate({
      title: 'Stop',
      description:
        'Stops playing, leaves the app where it is, and shows the steps again',
    }),
    GroupPlayed: Schema.Struct({
      id: Schema.NullOr(flowId).annotate({ examples: [null, 'notes'] }),
    }).annotate({
      title: 'Run flows',
      description:
        'Plays one flow, all of a group, or with null every one, at once, and marks each',
    }),
    SoundKnown: { isOn: Schema.Boolean },
    Reached: { at: FlowAt },
    Ended: { report: FlowReport },
    Refused: { why: Schema.String },
    Checked: { id: Schema.String, report: FlowReport },
  },
  emits: { Marked: { mark: Mark } },
});

export type PartMark = 'None' | 'Done' | 'Now' | 'Failed';

export interface ActRow {
  readonly says: string;
  readonly mark: PartMark;
}

export interface PartRow {
  readonly name: string;
  readonly about: string | null;
  readonly mark: PartMark;
  readonly why: string | null;
  readonly acts: ReadonlyArray<ActRow>;
  readonly share: number;
}

export interface Beside {
  readonly back: number | null;
  readonly next: number | null;
}

export interface ChoiceRow {
  readonly id: string;
  readonly name: string;
  readonly about: string | null;
}

export interface ChoiceGroup {
  readonly id: string;
  readonly name: string;
  readonly choices: ReadonlyArray<ChoiceRow>;
  readonly isFolding: boolean;
  readonly isOpen: boolean;
}

export type FlowMark = 'None' | 'Checking' | 'Passed' | 'Failed';

export interface FlowRow {
  readonly id: string;
  readonly name: string;
  readonly starts: string | null;
  readonly depth: number;
  readonly isGroup: boolean;
  readonly isOpen: boolean;
  readonly count: number;
  readonly mark: FlowMark;
  readonly why: string | null;
}

export interface ChangedRow extends FlowRow {
  readonly isSeen: boolean;
}

export interface ChangedGroup {
  readonly id: string;
  readonly name: string;
  readonly rows: ReadonlyArray<ChangedRow>;
}

export interface Changed {
  readonly groups: ReadonlyArray<ChangedGroup>;
  readonly left: number;
  readonly isOpen: boolean;
}
