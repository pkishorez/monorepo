import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { PROMPT_MAX, TITLE_MAX } from '@kestack/connect-plugin-bot/api';
import { cancel, deliver, remove, repick, retitle } from './commands.ts';
import { isWritable, type ChatShape } from './shared/index.ts';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';

export const init: InitOf<typeof ChatShape> = ({ key, chat }) => ({
  model: {
    key,
    chat,
    mcps: [],
    listed: false,
    unlisted: null,
    sheet: 'none',
    saving: false,
    sending: [],
    delivered: null,
    stopping: false,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof ChatShape> = {
  McpsListed: ({ mcps }) => ({ model: { mcps, listed: true, unlisted: null } }),
  McpsUnlisted: ({ reason }) => ({ model: { unlisted: reason } }),
  Sent: ({ id, text }, data) => {
    const { model } = data;
    const said = text.trim();
    if (said === '' || model.sending.length > 0 || !isWritable(data)) return {};
    if (said.length > PROMPT_MAX)
      return {
        model: {
          problem: `A message can be up to ${PROMPT_MAX.toLocaleString('en-GB')} characters.`,
        },
      };
    return {
      model: { sending: [...model.sending, id], problem: null },
      command: deliver({ key: model.key, chat: model.chat, id, text: said }),
    };
  },
  Delivered: ({ args, failed }, { model }) => ({
    model: {
      sending: model.sending.filter((id) => id !== args.id),
      ...(failed === null ? { delivered: args.id } : { problem: failed }),
    },
  }),
  Stopped: (_, data) =>
    data.model.stopping || !isWritable(data)
      ? {}
      : {
          model: { stopping: true, problem: null },
          command: cancel({ key: data.model.key, chat: data.model.chat }),
        },
  Cancelled: () => ({ model: { stopping: false } }),
  CancelFailed: ({ reason }) => ({
    model: { stopping: false, problem: reason },
  }),
  SheetOpened: ({ sheet }, data) =>
    isWritable(data) ? { model: { sheet, unlisted: null } } : {},
  SheetClosed: (_, { model }) =>
    model.saving ? {} : { model: { sheet: 'none' } },
  ToolsPicked: ({ mcps, web }, data) =>
    data.model.saving || !isWritable(data)
      ? {}
      : {
          model: { saving: true, problem: null },
          command: repick({
            key: data.model.key,
            chat: data.model.chat,
            mcps,
            web,
          }),
        },
  Renamed: ({ title }, data) => {
    const named = title.trim();
    if (data.model.saving || !isWritable(data) || named === '') return {};
    return {
      model: { saving: true, problem: null },
      command: retitle({
        key: data.model.key,
        chat: data.model.chat,
        title: named.slice(0, TITLE_MAX),
      }),
    };
  },
  DeleteAsked: (_, data) =>
    data.model.saving || !isWritable(data)
      ? {}
      : {
          model: { saving: true, problem: null },
          command: remove({ key: data.model.key, chat: data.model.chat }),
        },
  Repicked: ({ failed }) =>
    failed === null
      ? { model: { saving: false, sheet: 'none' } }
      : { model: { saving: false, problem: failed } },
  Retitled: ({ failed }) =>
    failed === null
      ? { model: { saving: false, sheet: 'none' } }
      : { model: { saving: false, problem: failed } },
  Removed: ({ failed }) =>
    failed === null
      ? {
          model: { saving: false, sheet: 'none' },
          command: Router.backTo(PluginUi.route(BotPlugin)),
        }
      : { model: { saving: false, problem: failed } },
  ProblemDismissed: () => ({ model: { problem: null } }),
  UpAsked: () => ({ command: Router.replace(PluginUi.route(BotPlugin)) }),
};
