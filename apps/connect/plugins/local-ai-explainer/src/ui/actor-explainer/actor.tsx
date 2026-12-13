import { View } from '@kestack/kabuki/react';
import {
  init,
  workers,
  ExplainerOn,
  SetupOn,
  PositionsOn,
  JournalOn,
  ExplainerShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Explainer = ExplainerShape.build({
  init,
  workers,
  on: updates,
  data: {
    positions: PositionsOn.follow(({ props }) => ({
      computer: props.computer.id,
    })),
    journal: JournalOn.follow(({ props }) => ({ computer: props.computer.id })),
    setup: SetupOn.follow(({ props }) => ({ computer: props.computer.id })),
    series: ExplainerOn.follow(({ props }) => ({
      computer: props.computer.id,
    })),
  },
});

export const ExplainerView = View.make(Explainer, (self) => <Body {...self} />);
