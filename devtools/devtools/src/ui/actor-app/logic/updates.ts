import type { UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import type { AppShape } from './shared/index.js';

export const updates: UpdatesOf<typeof AppShape> = {
  HomeOpened: () => ({ command: Router.push(routes.Home()) }),
  FakeAppsOpened: () => ({ command: Router.push(routes.FakeApps()) }),
};
