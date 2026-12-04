import { View } from '@kestack/kabuki/react';
import { CardShape, init, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Card = CardShape.build({ init, on: updates });

export const CardView = View.make(Card, (self) => <Body {...self} />);
