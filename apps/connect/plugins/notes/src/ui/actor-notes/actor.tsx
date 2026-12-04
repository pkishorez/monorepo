import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  NoteEditor,
  NoteEditorView,
} from './children/actor-note-editor/index.ts';
import { NoteList, NoteListView } from './children/actor-note-list/index.ts';
import {
  data,
  editorInputOf,
  editorKeys,
  editorPropsOf,
  init,
  isListShown,
  listPropsOf,
  NotePage,
  NotesShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Notes = NotesShape.build({
  init,
  on: updates,
  data,
  pages: { Note: NotePage.build() },
  children: {
    list: Actor.child(NoteList, { while: isListShown, props: listPropsOf }),
    editor: Actor.child(NoteEditor, {
      each: editorKeys,
      input: editorInputOf,
      props: editorPropsOf,
      emits: {
        Edited: (_, id) => ({ _tag: 'Edited', id }),
        PinChanged: ({ pinned }, id) => ({ _tag: 'PinChanged', id, pinned }),
        Settled: (_, id) => ({ _tag: 'Settled', id }),
      },
    }),
  },
});

export const NotesView = View.make(Notes, (self) => (
  <Body
    {...self}
    list={
      self.children.list ? <NoteListView instance={self.children.list} /> : null
    }
    editors={self.children.editor.map((editor) => (
      <NoteEditorView key={editor.address} instance={editor} />
    ))}
  />
));
