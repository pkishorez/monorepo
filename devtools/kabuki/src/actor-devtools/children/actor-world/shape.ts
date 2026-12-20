import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FakeNow,
  ListedScene,
  Report,
} from '../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { Input } from '../../shared/index.ts';

const Result = Schema.Struct({
  ok: Schema.Boolean,
  reason: Schema.NullOr(Schema.String),
});

export const WorldShape = Actor.define('World', {
  description:
    'The app’s fake world: each fake service as it is now with its controls, and the Scenes to run',
  requires: [KabukiSession],
  props: { awake: Schema.Boolean },
  model: {
    fakes: Schema.Array(FakeNow),
    scenes: Schema.Array(ListedScene),
    at: Schema.NullOr(Schema.String),
    open: Schema.Array(Schema.String),
    telling: Schema.Boolean,
    turned: Schema.Array(Schema.String),
    playing: Schema.NullOr(Schema.String),
    played: Schema.NullOr(Schema.String),
    results: Schema.Record(Schema.String, Result),
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    Heard: { fakes: Schema.Array(FakeNow) },
    Listed: { scenes: Schema.Array(ListedScene) },
    Unfolded: Schema.Struct({ fake: Schema.String }).annotate({
      title: 'Open or close a fake service',
      description:
        'Shows or hides one fake service as it is now, with its controls',
    }),
    ScenesOpened: Schema.Struct({}).annotate({
      title: 'Show the Scenes',
      description: 'Opens the drawer with the Scenes the app can run',
    }),
    ScenesClosed: Schema.Struct({}).annotate({
      title: 'Close the Scenes',
      description: 'Closes the drawer with the Scenes',
    }),
    Turned: Schema.Struct({ id: Schema.String }).annotate({
      title: 'Open or close a Scene',
      description: 'Shows or hides what may follow one Scene',
    }),
    Ran: Schema.Struct({
      fake: Schema.String,
      control: Schema.String,
      payload: Schema.Unknown,
    }).annotate({
      title: 'Run a control',
      description:
        'Runs one control of one Fake and does not wait: what it changes shows in the Fake’s state, and only a refusal comes back',
    }),
    Jumped: Schema.Struct({ id: Schema.String }).annotate({
      title: 'Execute a Scene',
      description:
        'Starts the app and its fakes over, and plays the path to one Scene',
    }),
    StartedOver: Schema.Struct({}).annotate({
      title: 'Start everything over',
      description: 'Opens the app again, every Fake as it started',
    }),
    Reported: { report: Report },
    Refused: { problem: Schema.String },
  },
});

export interface Control {
  readonly id: string;
  readonly label: string;
  readonly description: string | null;
  readonly input: Input;
  readonly can: boolean;
}

export interface Fake {
  readonly name: string;
  readonly label: string;
  readonly changed: boolean;
  readonly open: boolean;
  readonly problem: string | null;
  readonly fields: ReadonlyArray<readonly [string, string]>;
  readonly controls: ReadonlyArray<Control>;
}

export interface Told {
  readonly id: string;
  readonly name: string;
  readonly guides: ReadonlyArray<boolean> | null;
  readonly last: boolean;
  readonly open: boolean | null;
  readonly playing: boolean;
  readonly played: boolean;
  readonly ok: boolean | null;
  readonly reason: string | null;
}

export interface ActorScenes {
  readonly actor: string;
  readonly scenes: ReadonlyArray<Told>;
}

export interface Grouped {
  readonly app: ReadonlyArray<Told>;
  readonly actors: ReadonlyArray<ActorScenes>;
}
