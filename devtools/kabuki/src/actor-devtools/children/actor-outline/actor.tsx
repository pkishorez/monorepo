import { View } from '@kestack/kabuki/react';
import { OutlineShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Outline = OutlineShape.build({ init, on: updates, workers });

export const OutlineView = View.make(Outline, (self) => <Body {...self} />);
