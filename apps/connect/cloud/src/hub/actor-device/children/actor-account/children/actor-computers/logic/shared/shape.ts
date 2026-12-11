import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { Pages } from '../../../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../../../services/phone/contract/index.ts';
import { Grouping, Listing } from '../../../../../../logic/shared/index.ts';
import {
  Change,
  Computer,
  Door,
  Plugin,
  Write,
} from '../../../../logic/shared/index.ts';

export { Grouping };

export const LastGrouping = Replica.read('Computers.Grouping', {
  uses: [Listing],
  args: Schema.Struct({ account: Schema.String }),
  query:
    ({ account }) =>
    (q) =>
      q.from({ grouping: Listing.at(account).grouping }),
});

export const ComputersShape = Actor.define('Computers', {
  description:
    'Every Computer of the Account and every app on its list, grouped by app or by Computer: online or not, its kind, and the apps on it with how each runs, its Status line and a held update; stop or start an app, reload one that isn’t working, rename or remove a Computer, or open an app on its own page',
  requires: [Cloud, Listing, Pages, Phone],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
    stale: Schema.NullOr(Schema.String),
    email: Schema.String,
  },
  model: {
    account: Schema.String,
    grouping: Schema.NullOr(Grouping),
    writes: Schema.Array(Write),
    connecting: Schema.Boolean,
  },
  data: {
    grouping: LastGrouping.result,
    doors: { schema: Schema.Array(Door), initial: [] },
  },
  message: {
    GroupingChosen: Schema.Struct({ grouping: Grouping }).annotate({
      description:
        'Group the Computers tab by app or by Computer; this browser remembers the choice for the Account',
    }),
    ConnectOpened: Schema.Struct({ open: Schema.Boolean }).annotate({
      description:
        'Show or put away the command that connects another Computer; while it shows, a new Computer is looked for every few seconds',
    }),
    ChangeChosen: Schema.Struct({ change: Change }).annotate({
      description:
        'Stop or Start an app on a Computer, Reload one that isn’t working (its setup checks run again and it starts if they pass), Rename a Computer (null gives back the name it reports) or RemoveComputer; shown at once, and taken back with why if Cloud refuses it',
    }),
    ChangeEnded: { id: Schema.String, reason: Schema.NullOr(Schema.String) },
    FailureDismissed: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put away why a change failed, by the id of its write',
    }),
  },
});
