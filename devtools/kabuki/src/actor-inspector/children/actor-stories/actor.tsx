import { View } from '@kestack/kabuki/react';
import { StoriesShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Stories = StoriesShape.build({ init, on: updates, workers });

export const StoriesView = View.make(Stories, (self) => <Body {...self} />);
