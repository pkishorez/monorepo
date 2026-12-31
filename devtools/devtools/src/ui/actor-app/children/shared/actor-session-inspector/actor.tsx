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
import { InspectorTabKept, SessionInspectorShape } from './shape.js';
import { sessionLayer } from './capabilities/session/real/index.js';
import { Body } from './view/index.js';

export const SessionInspector = SessionInspectorShape.build({
  on: {
    TabSwitched: ({ tab }) => ({
      command: Preferences.upsert([InspectorTabKept.row(tab)]),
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
      props: () => ({ awake: true }),
      emits: {
        Switched: ({ tab }) => ({ _tag: 'TabSwitched', tab }),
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
