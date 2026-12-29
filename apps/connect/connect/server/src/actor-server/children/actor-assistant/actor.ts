import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { keepRow, refusedFor, settled, toKeep } from '../../shared/index.ts';
import { Chat } from './children/actor-chat/index.ts';
import { keep, operations, recover } from './effects.ts';
import { AssistantShape } from './shape.ts';
import type { Chat as ChatRow } from './shape.ts';
import {
  asksBut,
  asksWithout,
  awakeChats,
  findAsk,
  isAtRest,
  isResting,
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

const used = (model: Model, chatId: string, app: string, isOn: boolean) => ({
  ...asked(model, chatId, ({ without }) => ({
    without: [...without.filter((one) => one !== app), ...(isOn ? [] : [app])],
  })),
  asks: model.asks.flatMap((ask) => {
    if (ask.chatId !== chatId || ask.app !== app || ask.question !== null)
      return [ask];
    return isOn ? [{ ...ask, answer: true }] : [];
  }),
});

export const Assistant = AssistantShape.build({
  init: ({ connect }) => ({
    model: {
      connect,
      chats: [],
      latest: [],
      asks: [],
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
        UseAsked: ({ chatId, app, isOn }, { model }) => ({
          model: used(model, chatId, app, isOn),
        }),
        LeaveAsked: ({ ask, call }, { model }) => {
          if (isResting(find(model, ask.chatId))) return {};
          const { calls, answer } = findAsk(model, ask) ?? {
            calls: [],
            answer: null,
          };
          return {
            model: {
              asks: [
                ...asksBut(model, ask),
                {
                  ...ask,
                  answer,
                  calls: [...calls.filter((one) => one !== call), call],
                },
              ],
            },
          };
        },
        CallDropped: ({ chatId, askId, call }, { model }) => {
          const ask = findAsk(model, { chatId, askId });
          if (ask === undefined || ask.answer !== null) return {};
          const calls = ask.calls.filter((one) => one !== call);
          return {
            model: {
              asks:
                calls.length === 0
                  ? asksBut(model, ask)
                  : model.asks.map((one) =>
                      one === ask ? { ...ask, calls } : one,
                    ),
            },
          };
        },
        Decided: ({ chatId, askId, isYes }, { model }) => {
          const ask = findAsk(model, { chatId, askId });
          if (ask === undefined || ask.answer !== null) return {};
          if (isYes && ask.question === null)
            return { model: used(model, chatId, ask.app, true) };
          return {
            model: {
              asks: model.asks.map((one) =>
                one === ask ? { ...one, answer: isYes } : one,
              ),
            },
          };
        },
        RemoveAsked: ({ chatId, at }, { model }) => ({
          model: {
            ...asked(model, chatId, () => ({ removedAt: at })),
            asks: asksWithout(model, chatId),
          },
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
            asks: model.asks.filter(
              (ask) => ask.chatId !== chatId || ask.answer === null,
            ),
          },
        }),
        SessionChanged: ({ chatId, session, at }, { model }) => ({
          model: {
            ...happened(model, chatId, (chat) => ({
              session,
              saidAt:
                isAtRest(session) && !isAtRest(chat.session) ? at : chat.saidAt,
            })),
            asks: isAtRest(session) ? asksWithout(model, chatId) : model.asks,
          },
        }),
        ChatBroke: ({ chatId, why }, { model }) => ({
          model: {
            ...happened(model, chatId, () => ({ prompts: [], problem: why })),
            asks: asksWithout(model, chatId),
          },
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
              asks: model.asks.filter(
                (ask) =>
                  ask.chatId !== chatId ||
                  ask.question !== null ||
                  ask.answer === null,
              ),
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
          input: ({ model, row }) => ({
            chatId: row.chatId,
            connect: model.connect,
          }),
          props: ({ model, props, row }) => ({
            computers: props.computers,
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
