import { View } from '@kestack/kabuki/react';
import { RemoteShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Remote = RemoteShape.build({ init, on: updates, workers });

export const RemoteView = View.make(Remote, (self) => <Body {...self} />);
