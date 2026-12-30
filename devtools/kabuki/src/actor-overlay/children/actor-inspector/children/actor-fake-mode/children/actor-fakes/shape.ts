import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { FakeNow } from '../../../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../../../services/kabuki-session/contract/index.ts';
import type { Input } from '../../../../shared/index.ts';

const Refusal = Schema.Struct({ fake: Schema.String, why: Schema.String });

export const FakesShape = Actor.define('Fakes', {
  description:
    'Everything the app runs on that is not real: each Fake as it is now, with every one of its controls',
  requires: [KabukiSession],
  props: { fakes: Schema.Array(FakeNow) },
  model: {
    open: Schema.Array(Schema.String),
    refusal: Schema.NullOr(Refusal),
  },
  message: {
    Unfolded: Schema.Struct({
      fake: Schema.String.annotate({ examples: ['clock'] }),
    }).annotate({
      title: 'Open or close a Fake',
      description: 'Shows or hides one Fake as it is now, with its controls',
    }),
    Ran: Schema.Struct({
      fake: Schema.String.annotate({ examples: ['clock'] }),
      control: Schema.String.annotate({ examples: ['SkipAnHour'] }),
      payload: Schema.Unknown.annotate({ examples: [{}] }),
    }).annotate({
      title: 'Run a control',
      description:
        'Runs one control of one Fake: what it changes shows in the Fake’s state, and only a refusal comes back',
    }),
    NotRun: { refusal: Refusal },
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

export interface CardGroup {
  readonly title: string;
  readonly cards: ReadonlyArray<Card>;
}

export interface Card {
  readonly name: string;
  readonly label: string;
  readonly open: boolean;
  readonly problem: string | null;
  readonly state: ReadonlyArray<Line>;
  readonly controls: ReadonlyArray<Control>;
}
