import { Schema } from 'effect';
import type { Shown } from '@kestack/devtools-kabuki/devtools';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChosenPreferences,
  OpenTabs,
  Preferences,
  preference,
} from '../../../replica/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';

const PanelTabSchema: Schema.Codec<Shown['tab']> = Schema.Literals([
  'scenes',
  'world',
  'inside',
  'remote',
]);

export const PanelTab = preference('panel-tab', PanelTabSchema, 'scenes');

export const TabShape = Actor.define('Tab', {
  description:
    'One app open in a browser, seen and controlled from here, on the Panel tab last chosen on this device',
  requires: [
    DevtoolsServer,
    ...Replica.requires(OpenTabs, ChosenPreferences, Preferences),
  ],
  props: { name: Schema.String },
  data: { open: OpenTabs.data, preferences: ChosenPreferences.data },
  message: {},
});
