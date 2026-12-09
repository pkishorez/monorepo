import { View } from '@kestack/kabuki/react';
import {
  blockedUpdates,
  checkingUpdates,
  checkingWorkers,
  data,
  init,
  offUpdates,
  onUpdates,
  onWorkers,
  pausedWorkers,
  pausedUpdates,
  updates,
} from './logic/index.ts';
import { locationStatusOf, PeopleShape } from './logic/shared/index.ts';
import { Body, Status } from './view/index.ts';

export const People = PeopleShape.build({
  init,
  on: updates,
  data,
  states: {
    Checking: { on: checkingUpdates, workers: checkingWorkers },
    Off: { on: offUpdates },
    On: { on: onUpdates, workers: onWorkers },
    Paused: { on: pausedUpdates, workers: pausedWorkers },
    Blocked: { on: blockedUpdates },
  },
});

export const PeopleView = View.make(People, (self) => <Body {...self} />);

export const PeopleStatusView = View.make(People, (self) => (
  <Status status={locationStatusOf(self)} />
));
