import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FlowAt,
  FlowPlace,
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

const Tab = Schema.Literals(['flows', 'states']);
export type Tab = typeof Tab.Type;

const flowId = Schema.String.annotate({
  examples: ['notes', 'notes/keeps-one', 'changed:', 'changed:notes/keeps-one'],
});

export const FlowsShape = Actor.define('Flows', {
  description:
    'What a person does with the app, step by step, and each state of its components: picked and played, those an agent changed first, or put together from the steps there are',
  requires: [KabukiSession, FlowNotes],
  model: {
    listed: Schema.NullOr(ListedFlows),
    notes: Schema.NullOr(NotedFlows),
    seen: Schema.Array(Schema.String),
    tab: Tab,
    flow: Schema.NullOr(Schema.String),
    within: Schema.NullOr(Schema.String),
    isAutoplay: Schema.Boolean,
    story: Schema.Array(Schema.String),
    speed: FlowSpeed,
    hasSound: Schema.Boolean,
    report: Schema.NullOr(FlowReport),
    isAdding: Schema.Boolean,
    isListed: Schema.Boolean,
    isHappyOnly: Schema.Boolean,
    folds: Schema.Record(Schema.String, Schema.Boolean),
    results: Schema.Record(Schema.String, FlowReport),
  },
  state: {
    Idle: {},
    Playing: {
      run: Schema.Number,
      from: Schema.Number,
      fromAct: Schema.Number,
      until: Schema.NullOr(FlowPlace),
      at: Schema.NullOr(FlowAt),
      isPaused: Schema.Boolean,
    },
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
    TabPicked: Schema.Struct({ tab: Tab }).annotate({
      title: 'Show flows or states',
      description:
        'Shows the flows, or the components with all the states each can be in',
    }),
    Left: Schema.Struct({}).annotate({
      title: 'Back to the flows',
      description: 'Closes the flow, and shows the list of them',
    }),
    FlowOpened: Schema.Struct({ id: flowId }).annotate({
      title: 'Open a flow',
      description:
        'Shows the steps of this flow, or the states of this component, without playing it; with “changed:” before its id, the next one is the next an agent changed',
    }),
    PickPlayed: Schema.Struct({ id: flowId }).annotate({
      title: 'Play from the list',
      description:
        'Plays this flow, or those of a group one after another, or shows a component’s states one after another, over and over; “changed:” is all an agent changed, from the first not ticked off',
    }),
    NextPlayed: Schema.Struct({}).annotate({
      title: 'Play the next flow',
      description: 'Plays the flow after this one',
    }),
    AutoplayTurned: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Turn autoplay on or off',
      description:
        'Whether the next flow plays by itself once this one went well',
    }),
    Ticked: Schema.Struct({ id: flowId, isSeen: Schema.Boolean }).annotate({
      title: 'Tick a changed flow off',
      description:
        'Says that the person has checked a flow an agent changed, or has not; kept on this device until other flows are flagged',
    }),
    Folded: Schema.Struct({ id: flowId, isOpen: Schema.Boolean }).annotate({
      title: 'Fold or unfold',
      description:
        'Shows or hides the flows of a group, the steps that may be added from it, or the actions of a step',
    }),
    HappyTurned: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Show only the happy path',
      description:
        'Whether the list holds only the flows on the happy path, unfolded, or all of them',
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
      description:
        'Opens the app anew on fresh Fakes and plays the flow; of a component, shows its states one after another, over and over',
    }),
    Sought: Schema.Struct({
      to: Schema.Number.annotate({ examples: [0, 1, 2] }),
      act: Schema.optionalKey(Schema.Number.annotate({ examples: [0, 1, 2] })),
    }).annotate({
      title: 'Go to a step',
      description:
        'Opens the app anew, gets to where this step begins at once, or this action of it, and plays on from there; paused, it stands still there. Of a component, it shows this state, and stays in it',
    }),
    WentForward: Schema.Struct({}).annotate({
      title: 'One action forward',
      description:
        'Does the next action of the flow, and pauses after it; of a component, shows its next state',
    }),
    WentBack: Schema.Struct({}).annotate({
      title: 'One action back',
      description:
        'Opens the app anew, gets at once to where it was before the last action, and pauses there; of a component, shows the state before',
    }),
    Paused: Schema.Struct({}).annotate({
      title: 'Pause',
      description: 'Stops the time of the app where it is',
    }),
    Resumed: Schema.Struct({}).annotate({
      title: 'Resume',
      description:
        'Lets the time of the app go on; of a component, goes on to its next state',
    }),
    Stopped: Schema.Struct({}).annotate({
      title: 'Stop',
      description:
        'Stops what plays where it is, and lets the person use the app; the flow stays open, to play again',
    }),
    ListTurned: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'List the steps in the small player',
      description:
        'Shows or hides all the steps or states in the small player over the app; it goes on playing',
    }),
    SoundKnown: { isOn: Schema.Boolean },
    Reached: { at: FlowAt },
    Ended: { report: FlowReport },
    Refused: { why: Schema.String },
    Rested: {},
  },
  emits: { Marked: { mark: Mark }, Started: {} },
});

export type PartMark = 'None' | 'Done' | 'Now' | 'Failed';

export interface Line {
  readonly key: string;
  readonly text: string;
  readonly mark: PartMark;
  readonly share: number;
  readonly act: string | null;
  readonly count: string | null;
}

export interface ActRow {
  readonly act: number;
  readonly text: string;
  readonly mark: PartMark;
}

export interface PartRow {
  readonly id: string;
  readonly name: string;
  readonly about: string | null;
  readonly mark: PartMark;
  readonly why: string | null;
  readonly acts: ReadonlyArray<ActRow>;
  readonly count: string;
  readonly isOpen: boolean;
}

export interface NextFlow {
  readonly id: string;
  readonly name: string;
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

export type FlowMark = 'None' | 'Passed' | 'Failed';

export interface FlowRow {
  readonly id: string;
  readonly name: string;
  readonly why: string | null;
  readonly depth: number;
  readonly isGroup: boolean;
  readonly isOpen: boolean;
  readonly count: number;
  readonly states: number;
  readonly mark: FlowMark;
  readonly isSeen: boolean | null;
}
