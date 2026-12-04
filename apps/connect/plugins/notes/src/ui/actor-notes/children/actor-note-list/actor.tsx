import { View } from '@kestack/kabuki/react';
import { data, init, NoteListShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const NoteList = NoteListShape.build({ init, on: updates, data });

export const NoteListView = View.make(NoteList, (self) => <Body {...self} />);
