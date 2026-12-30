import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ListedScene,
  MoveProgress,
  PossibleMove,
} from '../../../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../../../services/kabuki-session/contract/index.ts';
import { Speed } from '../../../../../../shared/index.ts';
import { Mark } from '../../../../shared/index.ts';

const Moves = Schema.Array(PossibleMove);

const sceneId = Schema.String.annotate({
  examples: ['opens', 'opens/signs-in'],
});

export const PlayShape = Actor.define('Play', {
  description:
    'What the app can play: the Moves possible now, how fast they go, and the Scenes it can be taken to',
  requires: [KabukiSession],
  props: { isCard: Schema.Boolean, speed: Speed },
  model: {
    moves: Moves,
    scenes: Schema.Array(ListedScene),
    results: Schema.Record(Schema.String, Schema.NullOr(Schema.String)),
    last: Schema.NullOr(Schema.String),
    refused: Schema.NullOr(Schema.String),
    folds: Schema.Record(Schema.String, Schema.Boolean),
  },
  state: {
    Idle: {},
    Moving: {
      move: PossibleMove,
      shown: Moves,
      progress: Schema.NullOr(MoveProgress),
    },
    Going: {
      id: Schema.String,
      next: Schema.Array(Schema.String),
      shown: Moves,
      isAll: Schema.Boolean,
    },
  },
  message: {
    HeardMoves: { moves: Moves },
    Listed: { scenes: Schema.Array(ListedScene) },
    MovePlayed: Schema.Struct({
      id: Schema.String.annotate({ examples: ['Note/it-is-kept'] }),
    }).annotate({
      title: 'Play a Move',
      description:
        'Plays one thing that can happen now, with its gaps at the speed picked',
    }),
    MoveStepped: { progress: MoveProgress },
    MoveDone: {},
    MoveFailed: { why: Schema.String },
    ScenePlayed: Schema.Struct({ id: sceneId }).annotate({
      title: 'Go to a Scene',
      description:
        'Starts the app and its Fakes over, and takes it to one Scene at once',
    }),
    AllPlayed: Schema.Struct({}).annotate({
      title: 'Play all Scenes',
      description: 'Plays every Scene, one after another, and marks each',
    }),
    Went: { id: Schema.String, why: Schema.NullOr(Schema.String) },
    Stopped: Schema.Struct({}).annotate({
      title: 'Stop',
      description:
        'Stops the Move that plays, or plays no more Scenes after this one',
    }),
    Folded: Schema.Struct({ id: sceneId, isOpen: Schema.Boolean }).annotate({
      title: 'Fold a Scene',
      description:
        'Shows or hides the Scenes that go on from one, or the steps of a flow',
    }),
    SpeedPicked: Schema.Struct({ speed: Speed }).annotate({
      title: 'Pick a speed',
      description:
        'How long the gaps in a Move last: 0 for none, 1 as written, 3 for slow',
    }),
    Widened: Schema.Struct({}).annotate({
      title: 'Show all of DevTools',
      description: 'Turns the card into the whole of DevTools',
    }),
  },
  emits: {
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
    SpeedPicked: { speed: Speed },
    Widened: {},
  },
});

export type StepMark = 'None' | 'Done' | 'Now';

export interface StepRow {
  readonly kind: 'Screen' | 'Fake' | 'Wait';
  readonly says: string;
  readonly times: number;
  readonly mark: StepMark;
}

export interface MoveRow {
  readonly id: string;
  readonly name: string;
  readonly about: string | null;
  readonly length: string;
  readonly playing: string | null;
  readonly steps: ReadonlyArray<StepRow> | null;
}

export interface MoveGroup {
  readonly id: string;
  readonly title: string;
  readonly moves: ReadonlyArray<MoveRow>;
}

export type SceneMark = 'None' | 'Going' | 'Passed' | 'Failed';

export interface SceneRow {
  readonly id: string;
  readonly name: string;
  readonly actor: string | null;
  readonly depth: number;
  readonly isOpen: boolean | null;
  readonly isLast: boolean;
  readonly mark: SceneMark;
  readonly why: string | null;
}
