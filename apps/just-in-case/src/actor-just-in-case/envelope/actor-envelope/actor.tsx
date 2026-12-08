import { View } from '@kestack/kabuki/react';
import {
  data,
  init,
  openingUpdates,
  openingWorkers,
  sealedUpdates,
  sealedWorkers,
  unreachableUpdates,
} from './logic/index.ts';
import { EnvelopeShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Envelope = EnvelopeShape.build({
  init,
  data,
  states: {
    Opening: { on: openingUpdates, workers: openingWorkers },
    Sealed: { on: sealedUpdates, workers: sealedWorkers },
    Unreachable: { on: unreachableUpdates },
  },
});

export const EnvelopeView = View.make(Envelope, (self) => <Body {...self} />);
