import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../../../services/cloud/contract/index.ts';
import { Replica } from '@kestack/replica-toolkit';
import { Accepted } from '../../../../../../../../../replica/index.ts';
import {
  Change,
  Computer,
  Permissions,
  Plugin,
  Write,
} from '../../../../../../logic/shared/index.ts';

export const Offered = Schema.Struct({
  name: Schema.String,
  permissions: Permissions,
});
export type Offered = typeof Offered.Type;

export const AcceptedApps = Replica.query('Plugins.AcceptedApps', {
  requires: { accepted: Accepted },
  args: Schema.Struct({ account: Schema.String }),
  query:
    ({ account }, { accepted }) =>
    (q) =>
      q.from({ app: accepted.at({ account }) }),
});

export const PluginsShape = Actor.define('Plugins', {
  description:
    'The Account’s apps, each an official one added from Computers or a folder of the User’s own added with `ke-connect add`, turned on or off on every Computer, with what each may use; review what an update asks to use beyond that; remove one',
  requires: [Cloud, ...Replica.requires(Accepted)],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
  },
  model: {
    account: Schema.String,
    writes: Schema.Array(Write),
    reviewing: Schema.NullOr(Schema.String),
  },
  data: {
    offered: { schema: Schema.Array(Offered), initial: [] },
    accepted: AcceptedApps.data,
  },
  message: {
    ChangeChosen: Schema.Struct({ change: Change }).annotate({
      description:
        'TurnOn or TurnOff an app on one Computer, or RemovePlugin an app from the list; shown at once, and taken back with why if Cloud refuses it',
    }),
    ChangeEnded: { id: Schema.String, reason: Schema.NullOr(Schema.String) },
    FailureDismissed: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put away why a change failed, by the id of its write',
    }),
    ReviewChosen: Schema.Struct({ plugin: Schema.String }).annotate({
      description:
        'Look at what an app’s newest Version asks to use beyond what the User allowed it',
    }),
    ReviewAllowed: Schema.Struct({}).annotate({
      description:
        'Allow the app under review everything its newest Version asks to use',
    }),
    ReviewLeft: Schema.Struct({}).annotate({
      description: 'Close the review without allowing anything more',
    }),
  },
});
