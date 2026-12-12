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
    'The Account’s apps, each an official one added from a Computer’s page or a folder of the User’s own added with `ke-connect add`, turned on or off on every Computer; remove one',
  requires: [Cloud],
  input: Schema.Struct({ account: Schema.String }),
  props: {
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
  },
  model: {
    account: Schema.String,
    writes: Schema.Array(Write),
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
  },
});
