import { View } from '@kestack/kabuki/react';
import { FakeAppsShape, init, reads, updates, workers } from './logic/index.js';
import { Body, Start } from './view/index.js';

export const FakeApps = FakeAppsShape.build({
  init,
  on: updates,
  data: reads,
  workers,
});

export const FakeAppsView = View.make(FakeApps, (self) => <Body {...self} />);

export const StartButton = View.make(FakeApps, (self) => <Start {...self} />);
