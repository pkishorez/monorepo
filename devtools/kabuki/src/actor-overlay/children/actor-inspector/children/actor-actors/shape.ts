import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Branch } from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import { Wide } from '../../shared/index.ts';

const Address = Schema.String.annotate({ examples: ['Notes', 'Notes/note'] });

export const ActorsShape = Actor.define('Actors', {
  description:
    'The app’s Actors as a tree, each with its State; the one opened, in full; the box around one on the page; and picking one by tapping the page',
  requires: [KabukiSession],
  props: { wide: Wide, awake: Schema.Boolean },
  model: {
    root: Schema.NullOr(Branch),
    at: Schema.NullOr(Schema.String),
    marked: Schema.NullOr(Schema.String),
    turned: Schema.Array(Schema.String),
  },
  state: { Browsing: {}, Picking: {} },
  message: {
    Heard: { root: Branch },
    Opened: Schema.Struct({ address: Address }).annotate({
      title: 'Open an Actor',
      description:
        'Shows one Actor in full: its State, Model, Props, Workers and actions',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Back to the tree',
      description: 'Closes the Actor that is open',
    }),
    Located: Schema.Struct({ address: Address }).annotate({
      title: 'Show on the page',
      description: 'Draws a box around one Actor on the page',
    }),
    Cleared: Schema.Struct({}).annotate({
      title: 'Clear the box',
      description: 'Takes the box off the page',
    }),
    Turned: Schema.Struct({ id: Schema.String }).annotate({
      title: 'Open or close a branch',
      description: 'Shows or hides what is under one Actor, or a long list',
    }),
    PickStarted: Schema.Struct({}).annotate({
      title: 'Pick on the page',
      description:
        'Waits for a tap or a click on the page, then opens the innermost Actor drawn there',
    }),
    PickStopped: Schema.Struct({}).annotate({
      title: 'Stop picking',
      description: 'Stops waiting for a tap on the page',
    }),
    FellAsleep: {},
    Picked: { address: Schema.NullOr(Address) },
  },
  emits: { Located: {}, Picking: {}, Picked: {} },
});

export interface Entry {
  readonly id: string;
  readonly address: string | null;
  readonly name: string;
  readonly detail: string | null;
  readonly guides: ReadonlyArray<boolean> | null;
  readonly depth: number;
  readonly last: boolean;
  readonly open: boolean | null;
  readonly note: string;
  readonly tone: 'busy' | 'failed' | null;
  readonly actions: string | null;
  readonly actionsSaid: string | null;
  readonly drawn: boolean;
  readonly marked: boolean;
  readonly chosen: boolean;
}
