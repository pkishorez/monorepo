import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { noteRouteOf } from '../../../logic/shared/index.ts';
import { create } from './commands.ts';
import type { NoteListShape } from './shared/index.ts';

export const init: InitOf<typeof NoteListShape> = () => ({
  model: { query: '', creating: false },
});

export const updates: UpdatesOf<typeof NoteListShape> = {
  Searched: ({ query }) => ({ model: { query } }),
  Opened: ({ id }) => ({ command: Router.push(noteRouteOf(id)) }),
  CreateAsked: (_, { model }) =>
    model.creating ? {} : { model: { creating: true }, command: create() },
  CreateEnded: ({ id }) =>
    id === null
      ? { model: { creating: false } }
      : { model: { creating: false }, command: Router.push(noteRouteOf(id)) },
};
