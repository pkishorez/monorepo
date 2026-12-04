import { View } from '@kestack/kabuki/react';
import { init, NoteEditorShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const NoteEditor = NoteEditorShape.build({ init, on: updates, workers });

export const NoteEditorView = View.make(NoteEditor, (self) => (
  <Body {...self} />
));
