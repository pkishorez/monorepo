import {
  Devtools,
  DevtoolsView,
  KabukiSession,
  Page,
} from '@kestack/devtools-kabuki/devtools';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { OpenTabs } from '../../../replica/index.js';
import { TabShape } from './logic/shared/index.js';
import { sessionOf } from './capabilities/session/real/index.js';
import { Body } from './view/index.js';

export const Tab = TabShape.build({
  data: { open: OpenTabs.read(() => ({})) },
  provides: { capabilities: [KabukiSession, Page], layer: sessionOf },
  children: {
    devtools: Actor.child(Devtools, {
      input: () => ({ size: 'half', tab: 'outline', inline: true }),
    }),
  },
});

export const TabView = View.make(Tab, (self) => (
  <Body
    {...self}
    devtools={<DevtoolsView instance={self.children.devtools} />}
  />
));
