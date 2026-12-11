import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../../../services/cloud/contract/index.ts';
import {
  Change,
  Computer,
  Plugin,
  Write,
} from '../../../../../../logic/shared/index.ts';

export const PluginsShape = Actor.define('Plugins', {
  description:
    'The Account’s apps, each one the User added by GitHub address or with `ke-connect add`, turned on or off on every Computer; add one, or remove one',
  requires: [Cloud],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
    offline: Schema.Array(Schema.String),
  },
  model: {
    account: Schema.String,
    writes: Schema.Array(Write),
    draft: Schema.String,
    adding: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    DraftChanged: Schema.Struct({ text: Schema.String }).annotate({
      description:
        'Type the GitHub address of an app to add, github.com/<owner>/<repo>#<app>',
    }),
    AddChosen: Schema.Struct({}).annotate({
      description:
        'Add the app at the address typed: every Computer runs it. Refused at once when the address is wrong, or its name is taken',
    }),
    AddEnded: { reason: Schema.NullOr(Schema.String) },
    ChangeChosen: Schema.Struct({ change: Change }).annotate({
      description:
        'TurnOn or TurnOff an app on one Computer, or RemovePlugin an app from the list; shown at once, and taken back with why if Cloud refuses it',
    }),
    ChangeEnded: { id: Schema.String, reason: Schema.NullOr(Schema.String) },
    FailureDismissed: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put away why a change failed, by the id of its write',
    }),
  },
});
