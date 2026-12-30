import {
  Inspector,
  InspectorView,
  KabukiSession,
} from '@kestack/devtools-kabuki/devtools';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  ChosenPreferences,
  KabukiSessions,
  Preferences,
} from '../../../../replica/index.js';
import {
  InspectorSpeedKept,
  InspectorTabKept,
  SessionInspectorShape,
} from './shape.js';
import { sessionLayer } from './capabilities/session/real/index.js';
import { Body } from './view/index.js';

export const SessionInspector = SessionInspectorShape.build({
  on: {
    TabSwitched: ({ tab }) => ({
      command: Preferences.upsert([InspectorTabKept.row(tab)]),
    }),
    SpeedPicked: ({ speed }) => ({
      command: Preferences.upsert([InspectorSpeedKept.row(speed)]),
    }),
  },
  data: {
    sessions: KabukiSessions.read(() => ({})),
    preferences: ChosenPreferences.read(() => ({})),
  },
  provides: { capabilities: [KabukiSession], layer: sessionLayer },
  children: {
    inspector: Actor.child(Inspector, {
      while: ({ data }) => InspectorTabKept.loaded(data.preferences.value),
      input: ({ data, props }) => ({
        tab: props.opensOn ?? InspectorTabKept.chosen(data.preferences.value),
        wide: 'trail',
        floats: false,
      }),
      props: ({ data }) => ({
        awake: true,
        speed: InspectorSpeedKept.chosen(data.preferences.value),
      }),
      emits: {
        Switched: ({ tab }) => ({ _tag: 'TabSwitched', tab }),
        SpeedPicked: ({ speed }) => ({ _tag: 'SpeedPicked', speed }),
      },
    }),
  },
});

export const SessionInspectorView = View.make(SessionInspector, (self) => (
  <Body
    {...self}
    inspector={
      self.children.inspector === undefined ? null : (
        <InspectorView instance={self.children.inspector} />
      )
    }
  />
));
