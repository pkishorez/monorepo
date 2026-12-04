import { View } from '@kestack/kabuki/react';
import { HabitShape, init, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Habit = HabitShape.build({ init, on: updates });

export const HabitView = View.make(Habit, (self) => <Body {...self} />);
