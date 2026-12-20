import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { FakeNow } from '../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { Input } from '../../shared/index.ts';

export const WorldShape = Actor.define('World', {
  description:
    'The app’s fake world: each fake service as it is now, with its controls',
  requires: [KabukiSession],
  props: { awake: Schema.Boolean },
  model: {
    fakes: Schema.NullOr(Schema.Array(FakeNow)),
    open: Schema.Array(Schema.String),
    at: Schema.NullOr(Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    Heard: { fakes: Schema.Array(FakeNow) },
    Unfolded: Schema.Struct({ fake: Schema.String }).annotate({
      title: 'Open or close a fake service',
      description:
        'Shows or hides one fake service as it is now, with its controls',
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
