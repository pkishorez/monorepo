import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FakeNow,
  ListedStory,
  Report,
} from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import type { Input } from '../../../../logic/shared/index.ts';

export const WorldShape = Actor.define('World', {
  description:
    'The app’s fake world: each fake service as it is now with its controls, and the Stories to run',
  requires: [KabukiSession],
  props: { awake: Schema.Boolean },
  model: {
    fakes: Schema.Array(FakeNow),
    stories: Schema.Array(ListedStory),
    at: Schema.NullOr(Schema.String),
    open: Schema.Array(Schema.String),
    telling: Schema.Boolean,
    turned: Schema.Array(Schema.String),
    playing: Schema.NullOr(Schema.String),
    played: Schema.NullOr(Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    Heard: { fakes: Schema.Array(FakeNow) },
    Listed: { stories: Schema.Array(ListedStory) },
    Unfolded: Schema.Struct({ fake: Schema.String }).annotate({
      title: 'Open or close a fake service',
      description:
        'Shows or hides one fake service as it is now, with its controls',
    }),
    StoriesOpened: Schema.Struct({}).annotate({
      title: 'Show the Stories',
      description: 'Opens the drawer with the Stories the app can run',
    }),
    StoriesClosed: Schema.Struct({}).annotate({
      title: 'Close the Stories',
      description: 'Closes the drawer with the Stories',
    }),
    Turned: Schema.Struct({ id: Schema.String }).annotate({
      title: 'Open or close a Story',
      description: 'Shows or hides what may follow one Story',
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
      title: 'Execute a Story',
      description:
        'Starts the app and its fakes over, and plays the path to one Story',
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
}
