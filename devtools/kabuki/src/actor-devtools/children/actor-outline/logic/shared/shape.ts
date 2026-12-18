import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Action,
  Branch,
} from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import type { Input } from '../../../../logic/shared/index.ts';

export const OutlineShape = Actor.define('Outline', {
  description:
    'The app’s Actors as a tree, each with how much it can do now, and the actions of the one opened',
  requires: [KabukiSession],
  props: { awake: Schema.Boolean },
  model: {
    root: Schema.NullOr(Branch),
    at: Schema.NullOr(Schema.String),
    acting: Schema.Boolean,
    marked: Schema.NullOr(Schema.String),
    turned: Schema.Array(Schema.String),
    actions: Schema.NullOr(Schema.Array(Action)),
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    Heard: { root: Branch },
    Listed: { actions: Schema.Array(Action) },
    Opened: Schema.Struct({ address: Schema.String }).annotate({
      title: 'Open an Actor’s actions',
      description: 'Opens the drawer with what one Actor can do',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Close the actions',
      description: 'Closes the drawer with an Actor’s actions',
    }),
    Located: Schema.Struct({ address: Schema.String }).annotate({
      title: 'Show on the screen',
      description: 'Draws a box around one Actor on the screen',
    }),
    Cleared: Schema.Struct({}).annotate({
      title: 'Clear the box',
      description: 'Takes the box off the screen',
    }),
    Turned: Schema.Struct({ id: Schema.String }).annotate({
      title: 'Open or close a branch',
      description: 'Shows or hides what is under one Actor, or a long list',
    }),
    Ran: Schema.Struct({ message: Schema.Unknown }).annotate({
      title: 'Run an action',
      description: 'Sends one Message to the Actor whose actions are open',
    }),
    Refused: { problem: Schema.String },
  },
  emits: { Located: {} },
});

export interface Offered {
  readonly can: number;
  readonly all: number;
  readonly under: number;
}

export interface Entry {
  readonly id: string;
  readonly address: string | null;
  readonly name: string;
  readonly detail: string | null;
  readonly guides: ReadonlyArray<boolean> | null;
  readonly last: boolean;
  readonly open: boolean | null;
  readonly note: string;
  readonly tone: 'busy' | 'failed' | null;
  readonly drawn: boolean;
  readonly marked: boolean;
  readonly actions: Offered | null;
}

export interface Offer {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly input: Input;
  readonly can: boolean;
}
