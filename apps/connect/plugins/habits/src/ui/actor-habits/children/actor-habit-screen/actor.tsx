import { View } from '@kestack/kabuki/react';
import { HabitScreenShape, init, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const HabitScreen = HabitScreenShape.build({ init, on: updates });

export const HabitScreenView = View.make(HabitScreen, (self) => (
  <Body {...self} />
));
