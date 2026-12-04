import { View } from '@kestack/kabuki/react';
import { init, SetupShape, SetupSteps, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Setup = SetupShape.build({
  init,
  on: updates,
  data: { steps: SetupSteps.follow(({ model }) => ({ key: model.key })) },
});

export const SetupView = View.make(Setup, (self) => <Body {...self} />);
