import type { ComponentType, ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import {
  AccountsShape,
  clearFailedUpdates,
  clearingUpdates,
  clearingWorkers,
  init,
  openingUpdates,
  openUpdates,
  openWorkers,
  recallingUpdates,
  recallingWorkers,
  updates,
  waitingUpdates,
  workers,
} from './logic/index.js';
import { shownOf } from './logic/shared/index.js';
import { Body } from './view/index.js';

export const Accounts = AccountsShape.build({
  init,
  on: updates,
  workers,
  states: {
    Opening: { on: openingUpdates },
    Recalling: { on: recallingUpdates, workers: recallingWorkers },
    Waiting: { on: waitingUpdates },
    Open: { on: openUpdates, workers: openWorkers },
    Clearing: { on: clearingUpdates, workers: clearingWorkers },
    ClearFailed: { on: clearFailedUpdates },
  },
});

export const accountsViewOf = (options: {
  readonly title: string;
  readonly device: string;
  readonly Frame: ComponentType<{ readonly children?: ReactNode }>;
  readonly page: (account: string) => ReactNode;
}) =>
  View.make(Accounts, (self) => (
    <Body {...self} {...options} shown={shownOf(self)} />
  ));
