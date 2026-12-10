import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { Change, Computer, Write } from '../../../../logic/shared/index.ts';

export const ComputersShape = Actor.define('Computers', {
  description:
    'Every Computer of the Account: online or not, its kind, and the apps on it with how each runs, its Status line and a held update; stop or start an app, rename or remove a Computer',
  requires: [Cloud],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    stale: Schema.NullOr(Schema.String),
    email: Schema.String,
  },
  model: {
    account: Schema.String,
    writes: Schema.Array(Write),
  },
  message: {
    ChangeChosen: Schema.Struct({ change: Change }).annotate({
      description:
        'Stop or Start an app on a Computer, Rename a Computer (null gives back the name it reports) or RemoveComputer; shown at once, and taken back with why if Cloud refuses it',
    }),
    ChangeEnded: { id: Schema.String, reason: Schema.NullOr(Schema.String) },
    FailureDismissed: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put away why a change failed, by the id of its write',
    }),
  },
});
