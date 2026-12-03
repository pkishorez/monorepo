import { View } from '@kestack/kabuki/react';
import { HabitListShape, init, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const HabitList = HabitListShape.build({ init, on: updates });

export const HabitListView = View.make(HabitList, (self) => <Body {...self} />);
