import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import {
  FakeApps,
  FakeAppsView,
  StartDock,
} from './children/actor-fake-apps/index.js';
import { Home, HomeView } from './children/actor-home/index.js';
import { KnownFakeApps, OpenTabs } from '../replica/index.js';
import { routes } from '../routes.js';
import { AppShape } from './shape.js';
import { Body } from './view/index.js';

export const App = AppShape.build({
  on: {
    HomeOpened: () => ({ command: Router.push(routes.Home()) }),
    TabOpened: ({ name }) => ({ command: Router.push(routes.Tab({ name })) }),
    FakeAppOpened: ({ id }) => ({
      command: Router.push(routes.FakeApp({ id })),
    }),
    FakeAppsOpened: () => ({ command: Router.push(routes.FakeApps()) }),
  },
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
