import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  FakeApps,
  FakeAppsView,
  StartDock,
} from './children/actor-fake-apps/index.js';
import { Home, HomeView } from './children/actor-home/index.js';
import { KnownFakeApps, OpenTabs } from '../replica/index.js';
import { AppShape } from './logic/shared/index.js';
import { updates } from './logic/updates.js';
import { Body } from './view/index.js';

export const App = AppShape.build({
  on: updates,
  data: {
    known: KnownFakeApps.read(() => ({})),
    open: OpenTabs.read(() => ({})),
  },
  children: { home: Actor.child(Home), fakeApps: Actor.child(FakeApps) },
});

export const AppView = View.make(App, (self) => (
  <Body
    {...self}
    home={<HomeView instance={self.children.home} />}
    fakeApps={<FakeAppsView instance={self.children.fakeApps} />}
    start={<StartDock instance={self.children.fakeApps} />}
  />
));
