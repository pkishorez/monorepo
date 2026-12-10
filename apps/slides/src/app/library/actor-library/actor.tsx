import { View } from '@kestack/kabuki/react';
import { LibraryShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Library = LibraryShape.build({ init, on: updates, workers });

export const LibraryView = View.make(Library, (self) => <Body {...self} />);
