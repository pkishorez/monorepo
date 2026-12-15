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
    positions: PositionsOn.read(({ props }) => ({
      computer: props.computer.id,
    })),
    journal: JournalOn.read(({ props }) => ({ computer: props.computer.id })),
    setup: SetupOn.read(({ props }) => ({ computer: props.computer.id })),
    series: ExplainerOn.read(({ props }) => ({
      computer: props.computer.id,
    })),
  },
});

export const ExplainerView = View.make(Explainer, (self) => <Body {...self} />);
