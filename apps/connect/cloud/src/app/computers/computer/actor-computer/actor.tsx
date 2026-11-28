import { View } from '@kestack/kabuki/react';
import { ComputerShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computer = ComputerShape.build({ init, on: updates, workers });

export const ComputerView = View.make(Computer, (self) => <Body {...self} />);
