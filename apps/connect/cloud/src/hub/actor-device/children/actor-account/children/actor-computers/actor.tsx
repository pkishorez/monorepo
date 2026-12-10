import { View } from '@kestack/kabuki/react';
import { ComputersShape, init, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({ init, on: updates });

export const ComputersView = View.make(Computers, (self) => <Body {...self} />);
