import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ListedScene,
  Report,
} from '../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';

export const ScenesShape = Actor.define('Scenes', {
  description:
    'The app’s Scenes, each a moment to take it to, and which one it is at or has moved on from',
  requires: [KabukiSession],
  props: { awake: Schema.Boolean },
  model: {
    scenes: Schema.Array(ListedScene),
    failures: Schema.Record(Schema.String, Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  state: {
    Fresh: {},
    Playing: { id: Schema.String },
    At: { id: Schema.String },
    MovedOn: { id: Schema.String },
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
    StartedOver: Schema.Struct({}).annotate({
      title: 'Start over',
      description:
        'Plays the Scene the app was taken to again; before any, opens the app again with every Fake as it started',
    }),
    Reported: { report: Report },
    Refused: { problem: Schema.String },
    Unanswered: { problem: Schema.String },
    MovedOn: {},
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
  readonly head: Told | null;
  readonly name: string;
  readonly rows: ReadonlyArray<Told>;
}

export interface Where {
  readonly said: string | null;
  readonly name: string | null;
  readonly playing: boolean;
}
