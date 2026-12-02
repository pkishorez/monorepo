import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';
import type { SandboxShape } from './shared/index.ts';

const MOST_NOTES = 3;

export const init: InitOf<typeof SandboxShape> = ({ computer, plugin }) => ({
  model: {
    computer,
    plugin,
    custom: null,
    listed: false,
    page: null,
    failed: null,
    reads: 0,
    theme: 'dark',
    palette: 'dark',
    question: null,
    answered: null,
    notes: [],
  },
});

const routeAt = (computer: string, plugin: string, path: string) =>
  path === '/'
    ? router.Custom({ computer, plugin })
    : router.Custom({ computer, plugin, at: path });

export const updates: UpdatesOf<typeof SandboxShape> = {
  Listed: ({ custom }) => ({ model: { custom, listed: true } }),
  PageRead: (page) => ({ model: { page, failed: null } }),
  PageFailed: ({ why }) => ({ model: { failed: why } }),
  Reloaded: (_, { model }) => ({
    model: { reads: model.reads + 1, page: null, failed: null },
  }),
  ThemeSeen: ({ theme, palette }) => ({ model: { theme, palette } }),
  Moved: ({ path, replace }, { model }) => {
    const to = routeAt(model.computer, model.plugin, path);
    return { command: replace ? Router.replace(to) : Router.push(to) };
  },
  Asked: ({ question }, { model }) => ({
    model: {
      question,
      answered:
        model.question === null
          ? model.answered
          : { id: model.question.id, yes: false },
    },
  }),
  Answered: ({ id, yes }, { model }) =>
    model.question?.id === id
      ? { model: { question: null, answered: { id, yes } } }
      : {},
  Noted: ({ note }, { model }) => ({
    model: { notes: [...model.notes, note].slice(-MOST_NOTES) },
  }),
  NoteGone: ({ id }, { model }) => ({
    model: { notes: model.notes.filter((note) => note.id !== id) },
  }),
};
