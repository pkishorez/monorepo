import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';
import { add, remove, rename, retry } from './commands.ts';
import {
  type Adding,
  computerOf,
  type ComputerShape,
  firstPlugin,
  nameProblemOf,
  savedOf,
  startingName,
} from './shared/index.ts';

export const init: InitOf<typeof ComputerShape> = ({ id }) => ({
  model: {
    id,
    adding: null,
    dialog: null,
    draft: '',
    pending: false,
    failed: null,
  },
});

type Data = InstanceOf<typeof ComputerShape>;

const editing = (data: Data, change: Partial<Adding>) =>
  data.model.adding === null || data.model.adding.pending
    ? {}
    : {
        model: {
          adding: { ...data.model.adding, ...change, failed: null },
        },
      };

export const updates: UpdatesOf<typeof ComputerShape> = {
  AddOpened: ({ plugin }, data) => {
    const picked = plugin ?? firstPlugin(data);
    return {
      model: {
        adding: {
          plugin: picked,
          name: startingName(data, picked),
          runner: 'process',
          checked: false,
          pending: false,
          failed: null,
        },
      },
    };
  },
  AddClosed: (_, { model }) =>
    model.adding?.pending ? {} : { model: { adding: null } },
  PluginPicked: ({ plugin }, data) =>
    editing(data, {
      plugin,
      ...(data.model.adding?.checked === false &&
      data.model.adding.name === startingName(data, data.model.adding.plugin)
        ? { name: startingName(data, plugin) }
        : {}),
    }),
  NameTyped: ({ name }, data) => editing(data, { name }),
  NameLeft: (_, data) => editing(data, { checked: true }),
  RunnerPicked: ({ runner }, data) => editing(data, { runner }),
  AddSubmitted: (_, data) => {
    const { adding } = data.model;
    const saved = savedOf(data);
    if (adding === null || adding.pending || saved.account === null) return {};
    if (nameProblemOf(data, adding) !== null)
      return { model: { adding: { ...adding, checked: true } } };
    return {
      model: {
        adding: { ...adding, checked: true, pending: true, failed: null },
      },
      command: add({
        account: saved.account,
        computer: data.model.id,
        change: {
          _tag: 'Add',
          plugin: adding.plugin,
          name: adding.name,
          runner: adding.runner,
        },
      }),
    };
  },
  Added: () => ({ model: { adding: null } }),
  AddFailed: ({ reason }, { model }) =>
    model.adding === null
      ? {}
      : {
          model: {
            adding: { ...model.adding, pending: false, failed: reason },
          },
        },
  DialogOpened: ({ dialog }, data) => ({
    model: {
      dialog,
      draft: computerOf(data)?.name ?? '',
      failed: null,
    },
  }),
  DialogClosed: (_, { model }) =>
    model.pending ? {} : { model: { dialog: null, failed: null } },
  DraftTyped: ({ name }) => ({ model: { draft: name, failed: null } }),
  Renamed: (_, { model }) =>
    model.pending
      ? {}
      : {
          model: { pending: true, failed: null },
          command: rename({ id: model.id, name: model.draft }),
        },
  Removed: (_, { model }) =>
    model.pending
      ? {}
      : {
          model: { pending: true, failed: null },
          command: remove({ id: model.id }),
        },
  Settled: ({ removed }) => ({
    model: { pending: false, dialog: null },
    ...(removed ? { command: Router.replace(router.Home()) } : {}),
  }),
  ActionFailed: ({ reason }) => ({ model: { pending: false, failed: reason } }),
  InstancePicked: ({ plugin, instance }, { model }) => ({
    command: Router.replace(router.Status({ id: model.id, plugin, instance })),
  }),
  Upped: () => ({ command: Router.replace(router.Home()) }),
  Retried: () => ({ command: retry({}) }),
};
