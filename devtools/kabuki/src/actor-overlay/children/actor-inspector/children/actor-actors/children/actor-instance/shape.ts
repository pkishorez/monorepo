import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Action,
  Looked,
} from '../../../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../../../services/kabuki-session/contract/index.ts';
import { Wide } from '../../../../shared/index.ts';
import type { Input } from '../../../../shared/index.ts';

export const InstanceShape = Actor.define('Instance', {
  description:
    'One Actor’s Instance in full: its State, Model and Props, the Workers it runs, and the actions it takes now',
  requires: [KabukiSession],
  props: { address: Schema.String, wide: Wide },
  model: {
    looked: Schema.NullOr(Looked),
    actions: Schema.NullOr(
      Schema.Struct({ address: Schema.String, list: Schema.Array(Action) }),
    ),
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    Seen: { looked: Looked },
    Listed: { address: Schema.String, actions: Schema.Array(Action) },
    Ran: Schema.Struct({ message: Schema.Unknown }).annotate({
      title: 'Run an action',
      description: 'Sends one Message to the Actor that is open',
    }),
    Refused: { problem: Schema.String },
    Failed: { problem: Schema.String },
  },
});

export interface Offer {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly input: Input;
  readonly can: boolean;
  readonly why: string | null;
}

export interface Running {
  readonly id: string;
  readonly name: string;
  readonly key: string | null;
  readonly status: string;
  readonly failure: string | null;
}

export interface Part {
  readonly title: string;
  readonly value: unknown;
}
