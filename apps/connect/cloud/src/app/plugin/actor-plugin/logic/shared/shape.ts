import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { NOTHING_SAVED, Saved } from '../../../../logic/shared/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';
import { Store } from '@kestack/std-toolkit/replica';

export const PluginShape = Actor.define('Plugin', {
  description:
    "One Plugin's own screens, handed every Instance of it on every Computer.",
  requires: [Account, Reach, Store, Navigation],
  input: Schema.Struct({ plugin: Schema.String }),
  props: Schema.Struct({ pick: Schema.NullOr(Schema.String) }),
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  model: { plugin: Schema.String },
  message: {
    Upped: Schema.Struct({}).annotate({
      description: 'Go up to Home when no screen is below this Plugin',
    }),
    StatusOpened: { computer: Schema.String, instance: Schema.String },
    SettingsOpened: {},
  },
});
