import type { UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import type { AppShape } from './shared/index.js';

export const updates: UpdatesOf<typeof AppShape> = {
  HomeOpened: () => ({ command: Router.push(routes.Home()) }),
  TabOpened: ({ name }) => ({ command: Router.push(routes.Tab({ name })) }),
  FakeAppOpened: ({ id }) => ({ command: Router.push(routes.FakeApp({ id })) }),
  FakeAppsOpened: () => ({ command: Router.push(routes.FakeApps()) }),
};
