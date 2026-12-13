import { View } from '@kestack/kabuki/react';
import { ComputerPageShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const ComputerPage = ComputerPageShape.build({
  init,
  on: updates,
  workers,
});

export const ComputerPageView = View.make(ComputerPage, (self) => (
  <Body {...self} />
));
