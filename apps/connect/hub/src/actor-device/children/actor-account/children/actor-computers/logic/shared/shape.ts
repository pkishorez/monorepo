import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { Phone } from '../../../../../../../services/phone/contract/index.ts';
import {
  Change,
  Computer,
  Permissions,
  Plugin,
  Write,
} from '../../../../logic/shared/index.ts';
import { Replica } from '@kestack/replica-toolkit';
import { Accepted } from '../../../../../../../replica/index.ts';

export const Release = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
  about: Schema.String,
  version: Schema.NullOr(Schema.String),
  permissions: Permissions,
});
export type Release = typeof Release.Type;

export const ComputersShape = Actor.define('Computers', {
  description:
    'The Account’s Computers, all together or one picked from the list under the title: online or not, its kind, the apps on it with how each runs, its Status line and a held update, and for the picked one the official apps it can add; add an app to it or remove one from it, stop or start an app, reload one that isn’t working, rename or remove the Computer',
  requires: [Cloud, Phone, ...Replica.requires(Accepted)],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
    stale: Schema.NullOr(Schema.String),
    email: Schema.String,
  },
  state: {
    Settled: { missed: Schema.NullOr(Schema.String) },
    Refreshing: {},
  },
  model: {
    account: Schema.String,
    picked: Schema.NullOr(Schema.String),
    picking: Schema.Boolean,
    writes: Schema.Array(Write),
    connecting: Schema.Boolean,
    opened: Schema.NullOr(
      Schema.Struct({ computer: Schema.String, plugin: Schema.String }),
    ),
    adding: Schema.NullOr(Schema.String),
    asking: Schema.NullOr(
      Schema.Struct({ computer: Schema.String, plugin: Schema.String }),
    ),
  },
  data: {
    releases: { schema: Schema.Array(Release) },
  },
  message: {
    ComputerPicked: Schema.Struct({
      computer: Schema.NullOr(Schema.String),
    }).annotate({
      description:
        'Show one Computer alone, by its id from props.computers, with its apps and what is wrong with each in full; null shows every Computer together. Puts the list of Computers away. An Account with one Computer always shows that one',
    }),
    PickerOpened: Schema.Struct({ open: Schema.Boolean }).annotate({
      description:
        'Show or put away the list of Computers under the title, where one is picked and the list is refreshed',
    }),
    ConnectOpened: Schema.Struct({ open: Schema.Boolean }).annotate({
      description:
        'Show or put away the command that connects another Computer, which puts the list of Computers away; while it shows, a new Computer is looked for every few seconds',
    }),
    AppOpened: Schema.Struct({
      computer: Schema.String,
      plugin: Schema.String,
    }).annotate({
      description:
        'Open the actions of one app on one Computer: why it isn’t working, a held update, and Reload, Stop, Start and Remove',
    }),
    AppLeft: Schema.Struct({}).annotate({
      description: 'Put away the actions of the app that is open',
    }),
    AddOpened: Schema.Struct({ computer: Schema.String }).annotate({
      description:
        'Open the official apps a Computer can add; it closes once one is added',
    }),
    AddClosed: Schema.Struct({}).annotate({
      description: 'Put away the apps to add, without adding one',
    }),
    RefreshAsked: Schema.Struct({}).annotate({
      description:
        'Ask Cloud for the Computers again now, as pulling the page down does',
    }),
    RefreshEnded: { missed: Schema.NullOr(Schema.String) },
    ChangeChosen: Schema.Struct({ change: Change }).annotate({
      description:
        'Install an official app on a Computer by its name from data.releases, with runner process; TurnOff removes an app from one Computer and keeps its data there; Stop or Start an app; Reload one that isn’t working (its setup checks run again and it starts if they pass); Rename a Computer (null gives back the name it reports) or RemoveComputer. Shown at once, and taken back with why if Cloud refuses it',
    }),
    AddChosen: Schema.Struct({
      computer: Schema.String,
      plugin: Schema.String,
    }).annotate({
      description:
        'Add an official app from data.releases to a Computer; when the app asks to use keys, agents, files or the network, first ask the User to allow it',
    }),
    AddConfirmed: Schema.Struct({}).annotate({
      description:
        'Allow what the app being added asks to use, and add it to its Computer',
    }),
    AddLeft: Schema.Struct({}).annotate({
      description: 'Don’t allow it, and go back to the apps to add',
    }),
    ChangeEnded: { id: Schema.String, reason: Schema.NullOr(Schema.String) },
    FailureDismissed: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put away why a change failed, by the id of its write',
    }),
  },
});
