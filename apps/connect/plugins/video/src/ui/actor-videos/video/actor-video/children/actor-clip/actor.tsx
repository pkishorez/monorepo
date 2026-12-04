import { View } from '@kestack/kabuki/react';
import { ClipShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Clip = ClipShape.build({ init, on: updates, workers });

export const ClipView = View.make(Clip, (self) => <Body {...self} />);
