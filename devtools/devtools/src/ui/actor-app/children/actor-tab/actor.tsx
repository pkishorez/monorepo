import {
  Devtools,
  DevtoolsView,
  KabukiSession,
  Page,
} from '@kestack/devtools-kabuki/devtools';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { ChosenPreferences, OpenTabs } from '../../../replica/index.js';
import { PanelTab, TabShape } from './shape.js';
import { sessionOf } from './capabilities/session/real/index.js';
import { Body } from './view/index.js';

export const Tab = TabShape.build({
  data: {
    open: OpenTabs.read(() => ({})),
    preferences: ChosenPreferences.read(() => ({})),
  },
  provides: { capabilities: [KabukiSession, Page], layer: sessionOf },
  children: {
    devtools: Actor.child(Devtools, {
      while: ({ data }) => PanelTab.loaded(data.preferences.value),
      input: ({ data }) => ({
        size: 'half',
        tab: PanelTab.of(data.preferences.value),
        inline: true,
      }),
    }),
  },
});

export const TabView = View.make(Tab, (self) => (
  <Body
    {...self}
    devtools={
      self.children.devtools === undefined ? null : (
        <DevtoolsView instance={self.children.devtools} />
      )
    }
  />
));
