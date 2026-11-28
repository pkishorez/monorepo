import { View } from '@kestack/kabuki/react';
import { init, StatusShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Status = StatusShape.build({ init, on: updates, workers });

export const StatusView = View.make(Status, (self) => <Body {...self} />);
