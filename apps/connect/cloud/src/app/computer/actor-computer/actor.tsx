import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { ComputerShape, init, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computer = ComputerShape.build({
  init,
  on: updates,
  data: { saved: readSaved },
});

export const ComputerView = View.make(Computer, (self) => <Body {...self} />);
