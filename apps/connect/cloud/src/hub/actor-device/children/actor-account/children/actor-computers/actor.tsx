import { View } from '@kestack/kabuki/react';
import { pageDoors } from '../../logic/shared/index.ts';
import { ComputersShape, init, LastGrouping, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({
  init,
  on: updates,
  data: {
    grouping: LastGrouping.follow(({ model }) => ({ account: model.account })),
    doors: pageDoors,
  },
});

export const ComputersView = View.make(Computers, (self) => <Body {...self} />);
