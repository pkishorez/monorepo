import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { ComputersShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({
  init: () => ({ model: {} }),
  on: updates,
  data: { saved: readSaved },
});

export const ComputersView = View.make(Computers, (self) => <Body {...self} />);
