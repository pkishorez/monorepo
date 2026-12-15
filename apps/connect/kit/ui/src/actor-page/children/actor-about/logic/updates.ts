import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { checkForUpdate, clear, updateNow } from './commands.js';
import { type AboutShape, idle } from './shared/index.js';

export const init: InitOf<typeof AboutShape> = () => ({
  model: {
    confirming: false,
    clearing: false,
    now: null,
    exact: false,
    reading: null,
  },
});

export const updates: UpdatesOf<typeof AboutShape> = {
  ClearAsked: () => ({ model: { confirming: true } }),
  ClearCancelled: (_, { model }) =>
    model.clearing ? {} : { model: { confirming: false } },
  ClearConfirmed: (_, { model }) =>
    model.clearing || !model.confirming
      ? {}
      : { model: { clearing: true }, command: clear({}) },
  UpdateCheckAsked: (_, { data }) =>
    idle(data.installed.value) ? { command: checkForUpdate({}) } : {},
  UpdateAsked: (_, { data }) =>
    idle(data.installed.value) && data.installed.value?.newer !== null
      ? { command: updateNow({}) }
      : {},
  BuiltSwitched: (_, { model }) => ({ model: { exact: !model.exact } }),
  NotesOpened: ({ reading }) => ({ model: { reading } }),
  NotesClosed: () => ({ model: { reading: null } }),
  Ticked: ({ now }) => ({ model: { now } }),
};
