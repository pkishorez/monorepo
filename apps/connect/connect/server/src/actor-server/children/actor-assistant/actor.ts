import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { keepRow, refusedFor, settled, toKeep } from '../../shared/index.ts';
import { Chat } from './children/actor-chat/index.ts';
import { Memories } from './children/actor-memories/index.ts';
import { isRunFor, Schedules } from './children/actor-schedules/index.ts';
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
  keptChats,
  keptPrompts,
  latestWith,
  put,
  newChat,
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

const started = (model: Model, chat: ChatRow) => ({
  ...keepRow<ChatRow>(model, chat.chatId, null),
  chats: put(model.chats, chat),
  latest: latestWith(model.latest, chat.chatId),
});

const sent = (
  model: Model,
  chatId: string,
  prompt: ChatRow['prompts'][number],
) => ({
  ...asked(model, chatId, ({ prompts }) => ({
    prompts: [...prompts, prompt],
    saidAt: prompt.at,
    problem: null,
  })),
  latest: latestWith(model.latest, chatId),
});

const used = (model: Model, chatId: string, app: string, isOn: boolean) => ({
  ...asked(model, chatId, ({ without }) => ({
    without: [...without.filter((one) => one !== app), ...(isOn ? [] : [app])],
  })),
  asks: model.asks.flatMap((one) => {
    if (one.chatId !== chatId || one.ask._tag !== 'Use' || one.ask.app !== app)
      return [one];
    return isOn ? [{ ...one, answer: true }] : [];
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
  children: {
    memories: Actor.child(Memories),
    schedules: Actor.child(Schedules, {
      props: ({ model, state }) => ({
        chats:
          state._tag === 'Ready'
            ? keptChats(model).map(({ chatId, removedAt, prompts, begun }) => ({
                chatId,
                isRemoved: removedAt !== null,
                prompts: prompts.map(({ promptId }) => promptId),
                begun: begun?.promptId ?? null,
              }))
            : null,
      }),
      emits: {
        RunDue: ({ chatId, runId, what, due, at }) => ({
          _tag: 'RunDue',
          chatId,
          prompt: { promptId: runId, text: what, at, due },
        }),
        RunsDropped: ({ chatId, scheduleId }) => ({
          _tag: 'RunsDropped',
          chatId,
          scheduleId,
        }),
      },
    }),
  },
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
            ? { model: started(model, chat) }
            : {},
        SendAsked: ({ chatId, prompt }, { model }) =>
          seenPrompts(find(model, chatId)).some(
            ({ promptId }) => promptId === prompt.promptId,
          )
            ? {}
            : { model: sent(model, chatId, prompt) },
        RunDue: ({ chatId, prompt }, { model }) => {
          const chat = find(model, chatId);
          const isHandedOver = model.chats.some((one) =>
            seenPrompts(one).some(
              ({ promptId }) => promptId === prompt.promptId,
            ),
          );
          if (chat === undefined || isHandedOver) return {};
          return {
            model:
              chat.removedAt === null
                ? sent(model, chatId, prompt)
                : started(
                    model,
                    newChat({ ...chat, chatId: prompt.promptId, prompt }),
                  ),
          };
        },
        RunsDropped: ({ chatId, scheduleId }, { model }) => {
          const isRun = ({ promptId }: ChatRow['prompts'][number]) =>
            isRunFor(scheduleId, promptId);
          return find(model, chatId)?.prompts.some(isRun)
            ? {
                model: asked(model, chatId, ({ prompts }) => ({
                  prompts: prompts.filter((one) => !isRun(one)),
                })),
              }
            : {};
        },
        RenameAsked: ({ chatId, title }, { model }) => ({
          model: asked(model, chatId, () => ({ title })),
        }),
        UseAsked: ({ chatId, app, isOn }, { model }) => ({
          model: used(model, chatId, app, isOn),
        }),
        LeaveAsked: ({ asked: { chatId, ask }, call }, { model }) => {
          if (isResting(find(model, chatId))) return {};
          const which = { chatId, askId: ask.askId };
          const left = findAsk(model, which) ?? {
            chatId,
            ask,
            calls: [],
            answer: null,
          };
          return {
            model: {
              asks: [
                ...asksBut(model, which),
                {
                  ...left,
                  calls: [...left.calls.filter((one) => one !== call), call],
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
                  ? asksBut(model, { chatId, askId })
                  : model.asks.map((one) =>
                      one === ask ? { ...ask, calls } : one,
                    ),
            },
          };
        },
        Decided: ({ chatId, askId, isYes, when }, { model }) => {
          const found = findAsk(model, { chatId, askId });
          if (found === undefined || found.answer !== null) return {};
          const { ask } = found;
          if (isYes && ask._tag === 'Use')
            return { model: used(model, chatId, ask.app, true) };
          const decided =
            ask._tag === 'Schedule' && when !== null ? { ...ask, when } : ask;
          return {
            model: {
              asks: model.asks.map((one) =>
                one === found ? { ...one, ask: decided, answer: isYes } : one,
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
                (one) =>
                  one.chatId !== chatId ||
                  one.ask._tag !== 'Use' ||
                  one.answer === null,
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
