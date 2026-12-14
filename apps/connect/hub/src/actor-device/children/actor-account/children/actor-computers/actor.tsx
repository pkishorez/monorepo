import { View } from '@kestack/kabuki/react';
import { ComputersShape, data, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({
  init,
  on: updates,
  workers,
  data,
});

export const ComputersView = View.make(Computers, (self) => <Body {...self} />);
