import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { Phone } from '../../../../../../../services/phone/contract/index.ts';
import {
  Change,
  Computer,
  Plugin,
  Write,
} from '../../../../logic/shared/index.ts';

export const Release = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
  about: Schema.String,
  version: Schema.NullOr(Schema.String),
});
export type Release = typeof Release.Type;

export const ComputersShape = Actor.define('Computers', {
  description:
    'The Account’s Computers as a list, and one Computer’s page: online or not, its kind, the apps on it with how each runs, its Status line and a held update, and the official apps it can add; add an app to it or remove one from it, stop or start an app, reload one that isn’t working, rename or remove the Computer',
  requires: [Cloud, Phone],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
    stale: Schema.NullOr(Schema.String),
    email: Schema.String,
  },
  model: {
    account: Schema.String,
    opened: Schema.NullOr(Schema.String),
    awaiting: Schema.Boolean,
    writes: Schema.Array(Write),
    connecting: Schema.Boolean,
  },
  data: {
    releases: { schema: Schema.Array(Release) },
  },
  message: {
    ComputerOpened: Schema.Struct({ computer: Schema.String }).annotate({
      description:
        'Open one Computer’s page, by its id from props.computers: its apps, and the official apps it can add',
    }),
    ComputerClosed: Schema.Struct({}).annotate({
      description: 'Go back from a Computer’s page to the list of Computers',
    }),
    ConnectOpened: Schema.Struct({ open: Schema.Boolean }).annotate({
      description:
        'Show or put away the command that connects another Computer; while it shows, a new Computer is looked for every few seconds',
    }),
    ChangeChosen: Schema.Struct({ change: Change }).annotate({
      description:
        'Install an official app on a Computer by its name from data.releases, with runner process; TurnOff removes an app from one Computer and keeps its data there; Stop or Start an app; Reload one that isn’t working (its setup checks run again and it starts if they pass); Rename a Computer (null gives back the name it reports) or RemoveComputer. Shown at once, and taken back with why if Cloud refuses it',
    }),
    ChangeEnded: { id: Schema.String, reason: Schema.NullOr(Schema.String) },
    FailureDismissed: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put away why a change failed, by the id of its write',
    }),
    Waited: {},
    Arrived: { computer: Schema.String },
  },
});
