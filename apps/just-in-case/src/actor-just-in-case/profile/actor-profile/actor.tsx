import { View } from '@kestack/kabuki/react';
import {
  init,
  loadingUpdates,
  loadingWorkers,
  shownUpdates,
  shownWorkers,
  unreachableUpdates,
} from './logic/index.ts';
import { ProfileShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Profile = ProfileShape.build({
  init,
  states: {
    Loading: { on: loadingUpdates, workers: loadingWorkers },
    Shown: { on: shownUpdates, workers: shownWorkers },
    Unreachable: { on: unreachableUpdates },
  },
});

export const ProfileView = View.make(Profile, (self) => <Body {...self} />);
