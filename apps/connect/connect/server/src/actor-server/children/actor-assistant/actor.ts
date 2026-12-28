import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { keepRow, refusedFor, settled, toKeep } from '../../shared/index.ts';
import { Chat } from './children/actor-chat/index.ts';
import { keep, operations, recover } from './effects.ts';
import { AssistantShape } from './shape.ts';
import type { Chat as ChatRow } from './shape.ts';
import {
  awakeChats,
  isAtRest,
  keptPrompts,
  latestWith,
  put,
  seenPrompts,
} from './shared/index.ts';

type Model = InstanceOf<typeof AssistantShape>['model'];

const find = ({ chats }: Model, id: string) =>
  chats.find(({ chatId }) => chatId === id);

const asked = (
  model: Model,
  chatId: string,
  change: (chat: ChatRow) => Partial<ChatRow>,
) => {
  const before = find(model, chatId);
  if (before === undefined) return model;
  return {
    ...model,
    ...keepRow(model, chatId, before),
    chats: put(model.chats, { ...before, ...change(before) }),
  };
};

const happened = (
  model: Model,
  chatId: string,
  change: (chat: ChatRow) => Partial<ChatRow>,
) => {
  const chat = find(model, chatId);
  if (chat === undefined) return model;
  const changed = (one: ChatRow) => ({ ...one, ...change(one) });
  const before = model.keeping[chatId]?.before ?? chat;
  return {
    ...model,
    ...keepRow(
      { ...model, keeping: settled(model, chatId) },
      chatId,
      changed(before),
    ),
    chats: put(model.chats, changed(chat)),
  };
};

export const Assistant = AssistantShape.build({
  init: () => ({
    model: {
      chats: [],
      latest: [],
      keeping: {},
      refused: {},
      turn: 0,
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  states: {
    Recovering: {
      on: {
        Recovered: ({ chats }) => ({
          model: { chats },
          state: { _tag: 'Ready' },
        }),
      },
      workers: { recover: { run: recover } },
    },
    Ready: {
      on: {
        StartAsked: ({ chat }, { model }) =>
          find(model, chat.chatId) === undefined
            ? {
                model: {
                  ...keepRow<ChatRow>(model, chat.chatId, null),
                  chats: put(model.chats, chat),
                  latest: latestWith(model.latest, chat.chatId),
                },
              }
            : {},
        SendAsked: ({ chatId, prompt }, { model }) =>
          seenPrompts(find(model, chatId)).some(
            ({ promptId }) => promptId === prompt.promptId,
          )
            ? {}
            : {
                model: {
                  ...asked(model, chatId, ({ prompts }) => ({
                    prompts: [...prompts, prompt],
                    saidAt: prompt.at,
                    problem: null,
                  })),
                  latest: latestWith(model.latest, chatId),
                },
              },
        RenameAsked: ({ chatId, title }, { model }) => ({
          model: asked(model, chatId, () => ({ title })),
        }),
        RemoveAsked: ({ chatId, at }, { model }) => ({
          model: asked(model, chatId, () => ({ removedAt: at })),
        }),
        RestoreAsked: ({ chatId }, { model }) => ({
          model: asked(model, chatId, () => ({ removedAt: null })),
        }),
        PromptBegun: ({ chatId, promptId }, { model }) => ({
          model: {
            ...happened(model, chatId, ({ prompts, begun }) => ({
              prompts: prompts.filter((one) => one.promptId !== promptId),
              begun: prompts.find((one) => one.promptId === promptId) ?? begun,
            })),
            latest: latestWith(model.latest, chatId),
          },
        }),
        SessionChanged: ({ chatId, session, at }, { model }) => ({
          model: happened(model, chatId, (chat) => ({
            session,
            saidAt:
              isAtRest(session) && !isAtRest(chat.session) ? at : chat.saidAt,
          })),
        }),
        ChatBroke: ({ chatId, why }, { model }) => ({
          model: happened(model, chatId, () => ({ prompts: [], problem: why })),
        }),
        Kept: ({ chatId, turn }, { model }) =>
          model.keeping[chatId]?.turn === turn
            ? { model: { keeping: settled(model, chatId) } }
            : {},
        NotKept: ({ chatId, turn, why }, { model }) => {
          const keeping = model.keeping[chatId];
          if (keeping?.turn !== turn) return {};
          return {
            model: {
              keeping: settled(model, chatId),
              refused: refusedFor(model, chatId, why),
              chats:
                keeping.before === null
                  ? model.chats.filter((one) => one.chatId !== chatId)
                  : put(model.chats, keeping.before),
            },
          };
        },
      },
      workers: {
        keep: { each: ({ model }) => toKeep(model), run: keep },
      },
      children: {
        chats: Actor.child(Chat, {
          each: ({ model }) => awakeChats(model),
          key: (chat) => chat.chatId,
          input: ({ row }) => ({ chatId: row.chatId }),
          props: ({ model, row }) => ({
            agentId: row.agentId,
            prompts: keptPrompts(model, row),
            session: row.session,
          }),
          emits: {
            PromptBegun: ({ promptId }, chatId) => ({
              _tag: 'PromptBegun',
              chatId,
              promptId,
            }),
            SessionChanged: ({ session, at }, chatId) => ({
              _tag: 'SessionChanged',
              chatId,
              session,
              at,
            }),
            Broke: ({ why }, chatId) => ({ _tag: 'ChatBroke', chatId, why }),
          },
        }),
      },
    },
  },
});
