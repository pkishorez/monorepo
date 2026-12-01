import { View } from '@kestack/kabuki/react';
import {
  init,
  InstanceSetupShape,
  SetupSteps,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const InstanceSetup = InstanceSetupShape.build({
  init,
  on: updates,
  data: { steps: SetupSteps.follow(({ model }) => ({ key: model.key })) },
});

export const InstanceSetupView = View.make(InstanceSetup, (self) => (
  <Body {...self} />
));
