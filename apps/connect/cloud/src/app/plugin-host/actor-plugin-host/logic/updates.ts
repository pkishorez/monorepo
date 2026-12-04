import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';
import { trust } from './commands.ts';
import type { PluginHostShape } from './shared/index.ts';

const MOST_NOTES = 3;

export const init: InitOf<typeof PluginHostShape> = ({ plugin, computer }) => ({
  model: {
    plugin,
    computer,
    loaded: null,
    mounted: null,
    page: null,
    failed: null,
    reads: 0,
    theme: 'dark',
    palette: 'dark',
    question: null,
    answered: null,
    notes: [],
    asking: false,
  },
});

const routeAt = (plugin: string, computer: string | null, path: string) =>
  router.Plugin({
    plugin,
    ...(computer === null ? {} : { on: computer }),
    ...(path === '/' ? {} : { at: path }),
  });

const trusting = (
  { model, data }: InstanceOf<typeof PluginHostShape>,
  trusted: boolean,
) =>
  model.computer === null || data.saved.value.account === null
    ? {}
    : {
        command: trust({
          account: data.saved.value.account,
          computer: model.computer,
          plugin: model.plugin,
          trusted,
        }),
      };

export const updates: UpdatesOf<typeof PluginHostShape> = {
  Mounted: ({ release, key }) => ({
    model: { loaded: release, mounted: key, page: null, failed: null },
  }),
  PageRead: ({ release, token, document }) => ({
    model: {
      loaded: release,
      mounted: null,
      page: { token, document },
      failed: null,
    },
  }),
  LoadFailed: ({ release, why }) => ({
    model: { loaded: release, mounted: null, page: null, failed: why },
  }),
  Reloaded: (_, { model }) => ({
    model: {
      reads: model.reads + 1,
      loaded: null,
      mounted: null,
      page: null,
      failed: null,
    },
  }),
  ThemeSeen: ({ theme, palette }) => ({ model: { theme, palette } }),
  Moved: ({ path, replace }, { model }) => {
    const to = routeAt(model.plugin, model.computer, path);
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
  TrustAsked: (_, { model }) =>
    model.computer === null ? {} : { model: { asking: true } },
  TrustAnswered: ({ yes }, self) => ({
    model: { asking: false },
    ...(yes ? trusting(self, true) : {}),
  }),
  TrustDropped: (_, self) => trusting(self, false),
};
