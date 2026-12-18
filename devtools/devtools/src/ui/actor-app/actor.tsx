import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  FakeApps,
  FakeAppsView,
  StartButton,
  runningOf,
} from './children/actor-fake-apps/index.js';
import { Home, HomeView } from './children/actor-home/index.js';
import { AppShape } from './logic/shared/index.js';
import { updates } from './logic/updates.js';
import { Body } from './view/index.js';

export const App = AppShape.build({
  on: updates,
  children: { home: Actor.child(Home), fakeApps: Actor.child(FakeApps) },
});

export const AppView = View.make(App, (self) => (
  <Body
    {...self}
    running={useChild(self.children.fakeApps, runningOf) ?? []}
    home={<HomeView instance={self.children.home} />}
    fakeApps={<FakeAppsView instance={self.children.fakeApps} />}
    start={<StartButton instance={self.children.fakeApps} />}
  />
));
