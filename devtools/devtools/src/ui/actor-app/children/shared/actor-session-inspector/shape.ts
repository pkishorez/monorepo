import { Schema } from 'effect';
import {
  InspectorSpeed,
  InspectorTab,
} from '@kestack/devtools-kabuki/devtools';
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
  'play',
);

export const InspectorSpeedKept = preference(
  'inspector-speed',
  InspectorSpeed,
  1,
);

export const SessionInspectorShape = Actor.define('SessionInspector', {
  description:
    'One Kabuki Session’s Inspector, by its name: what it can play and its Fakes when it runs on fakes, its Actors and its Console, reached through the DevTools server, on the tab asked for or last chosen on this device',
  requires: [
    DevtoolsServer,
    ...Replica.requires(KabukiSessions, ChosenPreferences, Preferences),
  ],
  props: {
    name: Schema.String,
    opensOn: Schema.optionalKey(InspectorTab),
  },
  data: {
    sessions: KabukiSessions.data,
    preferences: ChosenPreferences.data,
  },
  message: {
    TabSwitched: Schema.Struct({ tab: InspectorTab }),
    SpeedPicked: { speed: InspectorSpeed },
  },
});
