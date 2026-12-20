import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import {
  FakeApps,
  FakeAppsView,
  StartDock,
} from './children/actor-fake-apps/index.js';
import {
  AddProjectDock,
  Projects,
  ProjectsView,
} from './children/actor-projects/index.js';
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
    ProjectOpened: ({ id }) => ({
      command: Router.push(routes.Project({ id })),
    }),
  },
  data: {
    known: KnownFakeApps.read(() => ({})),
    open: OpenTabs.read(() => ({})),
  },
  children: {
    projects: Actor.child(Projects),
    fakeApps: Actor.child(FakeApps),
  },
});

export const AppView = View.make(App, (self) => (
  <Body
    {...self}
    projects={<ProjectsView instance={self.children.projects} />}
    addProject={<AddProjectDock instance={self.children.projects} />}
    fakeApps={<FakeAppsView instance={self.children.fakeApps} />}
    start={<StartDock instance={self.children.fakeApps} />}
  />
));
