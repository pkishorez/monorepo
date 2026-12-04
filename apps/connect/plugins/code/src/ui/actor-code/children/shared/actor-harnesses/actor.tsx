import { View } from '@kestack/kabuki/react';
import { HarnessesShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Harnesses = HarnessesShape.build({
  init,
  on: updates,
  workers,
});

export const HarnessesView = View.make(Harnesses, (self) => <Body {...self} />);
