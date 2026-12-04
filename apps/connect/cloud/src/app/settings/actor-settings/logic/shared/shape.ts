import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import {
  NOTHING_SAVED,
  Saved,
  SETTINGS_SECTIONS,
} from '../../../../logic/shared/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const SettingsShape = Actor.define('Settings', {
  description:
    'Settings for this phone, one section at a time: the account, the theme, and the copy of your Computers this phone keeps for when it is offline.',
  requires: [Account, Navigation],
  props: Schema.Struct({ section: Schema.Literals(SETTINGS_SECTIONS) }),
  data: {
    saved: { schema: Saved, initial: NOTHING_SAVED },
    storage: { schema: Schema.NullOr(Schema.Finite) },
  },
  model: {
    clearing: Schema.Boolean,
    pending: Schema.Boolean,
    cleared: Schema.Boolean,
  },
  message: {
    ClearOpened: asked({}, 'Ask whether to clear what this phone saved'),
    ClearClosed: asked({}, 'Keep what this phone saved'),
    ClearConfirmed: asked(
      {},
      'Clear the copy of your Computers and Plugins this phone keeps for when it is offline. Your Computers keep their own data',
    ),
    Cleared: {},
  },
});
