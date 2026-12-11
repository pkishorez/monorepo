import { View } from '@kestack/kabuki/react';
import { pageDoors } from '../../logic/shared/index.ts';
import {
  ComputersShape,
  init,
  LastGrouping,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({
  init,
  on: updates,
  workers,
  data: {
    grouping: LastGrouping.follow(({ model }) => ({ account: model.account })),
    doors: pageDoors,
  },
});

export const ComputersView = View.make(Computers, (self) => <Body {...self} />);
