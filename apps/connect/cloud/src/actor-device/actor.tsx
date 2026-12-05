import { View } from '@kestack/kabuki/react';
import {
  checkingWorkers,
  data,
  init,
  signedInUpdates,
  signedInWorkers,
  signedOutUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { DeviceShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Device = DeviceShape.build({
  init,
  on: updates,
  workers,
  data,
  states: {
    Checking: { workers: checkingWorkers },
    SignedOut: { on: signedOutUpdates },
    SignedIn: {
      on: signedInUpdates,
      workers: signedInWorkers,
    },
  },
});

export const DeviceView = View.make(Device, (self) => (
  <div {...self.root}>
    <Body {...self} />
  </div>
));
