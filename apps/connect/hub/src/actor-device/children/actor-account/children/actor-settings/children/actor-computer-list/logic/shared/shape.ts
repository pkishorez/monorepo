import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../../../services/cloud/contract/index.ts';
import { Computer, Plugin } from '../../../../../../logic/shared/index.ts';

export const ComputerListShape = Actor.define('ComputerList', {
  description:
    'The Account’s Computers in the User’s own order, sorted by dragging a row’s handle, by the arrow keys on it, or from its menu; a row opens that Computer’s page',
  requires: [Cloud],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
  },
  model: {
    account: Schema.String,
    order: Schema.NullOr(Schema.Array(Schema.String)),
    opened: Schema.NullOr(Schema.String),
    failed: Schema.NullOr(Schema.String),
  },
  message: {
    ComputerOpened: Schema.Struct({ computer: Schema.String }).annotate({
      description:
        'Open one Computer’s page, by its id, over the list: its agents, models, keys and the apps it runs',
    }),
    ComputerClosed: Schema.Struct({}).annotate({
      description: 'Go back from a Computer’s page to the list',
    }),
    Reordered: Schema.Struct({
      computers: Schema.Array(Schema.String),
    }).annotate({
      description:
        'Put the Computers in this order, every id once; shown at once and kept for every device, or put back with why if Cloud refuses',
    }),
    ReorderEnded: {
      computers: Schema.Array(Schema.String),
      reason: Schema.NullOr(Schema.String),
    },
    FailureDismissed: Schema.Struct({}).annotate({
      description: 'Put away why the last sort failed',
    }),
  },
});
