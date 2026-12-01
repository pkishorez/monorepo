import { View } from '@kestack/kabuki/react';
import { CutClipShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const CutClip = CutClipShape.build({ init, on: updates, workers });

export const CutClipView = View.make(CutClip, (self) => <Body {...self} />);
