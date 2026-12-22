import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FakeNow,
  ListedScene,
  Report,
} from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import type { Input } from '../../shared/index.ts';

export const FakesShape = Actor.define('Fakes', {
  description:
    'The app on fakes: its Scenes, each a moment to take it to, and each fake service as it is now, with its controls',
  requires: [KabukiSession],
  model: {
    scenes: Schema.NullOr(Schema.Array(ListedScene)),
    failures: Schema.Record(Schema.String, Schema.String),
    problem: Schema.NullOr(Schema.String),
    fakes: Schema.NullOr(Schema.Array(FakeNow)),
    open: Schema.Array(Schema.String),
    ranOn: Schema.NullOr(Schema.String),
    refused: Schema.NullOr(Schema.String),
  },
  state: {
    Fresh: {},
    Playing: { id: Schema.String },
    At: { id: Schema.String },
  },
  message: {
    Listed: { scenes: Schema.Array(ListedScene) },
    Played: Schema.Struct({
      id: Schema.String.annotate({ examples: ['opens', 'opens/signs-in'] }),
    }).annotate({
      title: 'Play a Scene',
      description:
        'Starts the app and its fakes over, and plays the path to one Scene',
    }),
    Reported: { report: Report },
    NotPlayed: { problem: Schema.String },
    Heard: { fakes: Schema.Array(FakeNow) },
    Unfolded: Schema.Struct({
      fake: Schema.String.annotate({ examples: ['clock'] }),
    }).annotate({
      title: 'Open or close a fake service',
      description:
        'Shows or hides one fake service as it is now, with its controls',
    }),
    Ran: Schema.Struct({
      fake: Schema.String.annotate({ examples: ['clock'] }),
      control: Schema.String.annotate({ examples: ['SkipAnHour'] }),
      payload: Schema.Unknown.annotate({ examples: [{}] }),
    }).annotate({
      title: 'Run a control',
      description:
        'Runs one control of one Fake and does not wait: what it changes shows in the Fake’s state, and only a refusal comes back',
    }),
    NotRun: { problem: Schema.String },
  },
});

export interface Told {
  readonly id: string;
  readonly name: string;
  readonly depth: number;
  readonly here: boolean;
  readonly reason: string | null;
}

export interface Card {
  readonly id: string;
  readonly head: Told;
  readonly name: string;
  readonly rows: ReadonlyArray<Told>;
}

export interface Control {
  readonly id: string;
  readonly label: string;
  readonly description: string | null;
  readonly input: Input;
  readonly can: boolean;
}

export interface Line {
  readonly indent: number;
  readonly text: string;
}

export interface Fake {
  readonly name: string;
  readonly label: string;
  readonly open: boolean;
  readonly problem: string | null;
  readonly state: ReadonlyArray<Line>;
  readonly controls: ReadonlyArray<Control>;
}
