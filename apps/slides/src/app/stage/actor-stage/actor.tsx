import { View } from '@kestack/kabuki/react';
import {
  StageShape,
  init,
  liveUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Stage = StageShape.build({
  init,
  on: updates,
  workers,
  states: { Live: { on: liveUpdates } },
});

export const StageView = View.make(Stage, (self) => <Body {...self} />);
