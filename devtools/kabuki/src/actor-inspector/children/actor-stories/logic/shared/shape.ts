import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ListedStory,
  Report,
} from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';

const Refusal = Schema.Struct({ id: Schema.String, reason: Schema.String });

export const StoriesShape = Actor.define('Stories', {
  description:
    'The app’s Stories as a tree, each played with one click: the Fakes start over, the app starts again from init, and the path to it plays',
  requires: [KabukiSession],
  model: {
    stories: Schema.NullOr(Schema.Array(ListedStory)),
    playing: Schema.NullOr(Schema.String),
    report: Schema.NullOr(Report),
    refusal: Schema.NullOr(Refusal),
    passed: Schema.Record(Schema.String, Schema.Boolean),
    open: Schema.Array(Schema.String),
    detailed: Schema.Boolean,
  },
  message: {
    Listed: { stories: Schema.Array(ListedStory) },
    Chosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Plays one Story by its id, unless one is playing: the app starts over and the path to it plays; the path shows as the story so far, and what may follow it opens, every other branch closed',
    }),
    Detailed: Schema.Struct({ on: Schema.Boolean }).annotate({
      description:
        'Shows the steps under each Story of the one played last, or hides them',
    }),
    Toggled: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Opens or closes what may follow one Story, without playing it',
    }),
    Reported: { report: Report },
    Refused: Refusal,
  },
});

export type Mark = 'playing' | 'passed' | 'failed' | 'unplayed';

export interface Row {
  readonly id: string;
  readonly name: string;
  readonly sentence: string;
  readonly depth: number;
  readonly mark: Mark;
  readonly last: boolean;
  readonly next: number;
  readonly open: boolean;
}

export interface Last {
  readonly id: string;
  readonly playing: boolean;
  readonly ok: boolean;
  readonly stories: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly mark: Mark;
    readonly expect: Report['stories'][number]['expect'];
    readonly steps: ReadonlyArray<{
      readonly label: string;
      readonly mark: Mark;
      readonly reason?: string;
    }>;
  }>;
  readonly reason: string | null;
}
