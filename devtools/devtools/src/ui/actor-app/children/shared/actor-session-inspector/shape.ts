import { Schema } from 'effect';
import { InspectorTab } from '@kestack/devtools-kabuki/devtools';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChosenPreferences,
  KabukiSessions,
  Preferences,
  preference,
} from '../../../../replica/index.js';
import { DevtoolsServer } from '../../../../services/devtools-server/contract/index.js';

export const InspectorTabKept = preference(
  'inspector-tab',
  InspectorTab,
  'actors',
);

export const SessionInspectorShape = Actor.define('SessionInspector', {
  description:
    'One Kabuki Session’s Inspector, by its name: its Actors, Scenes, World and Console, reached through the DevTools server, on the tab last chosen on this device',
  requires: [
    DevtoolsServer,
    ...Replica.requires(KabukiSessions, ChosenPreferences, Preferences),
  ],
  props: { name: Schema.String },
  data: {
    sessions: KabukiSessions.data,
    preferences: ChosenPreferences.data,
  },
  message: {
    TabSwitched: Schema.Struct({ tab: InspectorTab }),
  },
});
