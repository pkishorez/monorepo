import type { InstanceOf } from '@kestack/kabuki/types';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { type Note, NotesPlugin } from '@kestack/connect-plugin-notes/api';
import type { NotesShape } from './shape.ts';

type Data = InstanceOf<typeof NotesShape>;

export const titleOf = (note: Pick<Note, 'title'>) =>
  note.title.trim() === '' ? 'Untitled' : note.title;

export const listRoute = PluginUi.route(NotesPlugin);

export const noteRouteOf = (id: string) =>
  PluginUi.route(NotesPlugin, { _tag: 'Note', id });

export const notesOf = ({ data }: Data) =>
  data.notes.value?._tag === 'Listed' ? data.notes.value.notes : null;

export const failedOf = ({ data }: Data) =>
  data.notes.value?._tag === 'Failed' ? data.notes.value.why : null;

export const openIdOf = ({ props }: Data) => {
  const { page } = props.route;
  return page?._tag === 'Note' ? page.id : null;
};

export const isListShown = (data: Data) =>
  notesOf(data) !== null && openIdOf(data) === null;

export const listPropsOf = (data: Data) => ({
  notes: notesOf(data) ?? [],
  now: data.data.notes.value?._tag === 'Listed' ? data.data.notes.value.at : 0,
});

export const editorKeys = (data: Data) => {
  if (notesOf(data) === null) return [];
  const open = openIdOf(data);
  return open === null || data.model.kept.includes(open)
    ? data.model.kept
    : [open, ...data.model.kept];
};

const noteOf = (data: Data, id: string) =>
  notesOf(data)?.find((note) => note.id === id) ?? null;

export const editorInputOf = (data: Data, id: string) => ({
  id,
  note: noteOf(data, id),
});

export const editorPropsOf = (data: Data, id: string) => ({
  note: noteOf(data, id),
  shown: openIdOf(data) === id,
});
