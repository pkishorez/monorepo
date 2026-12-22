import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import {
  KabukiApps,
  KabukiAppsView,
} from '../kabuki-apps/actor-kabuki-apps/index.js';
import { KabukiSessions } from '../replica/index.js';
import { routes } from '../routes.js';
import { AppShape } from './shape.js';
import { Body } from './view/index.js';

export const App = AppShape.build({
  on: {
    HomeOpened: () => ({ command: Router.push(routes.Home()) }),
    KabukiAppOpened: ({ name }) => ({
      command: Router.push(routes.KabukiApp({ name })),
    }),
  },
  data: { sessions: KabukiSessions.read(() => ({})) },
  children: { kabukiApps: Actor.child(KabukiApps) },
});

export const AppView = View.make(App, (self) => (
  <Body
    {...self}
    kabukiApps={<KabukiAppsView instance={self.children.kabukiApps} />}
  />
));
