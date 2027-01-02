import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { keepRow, refusedFor, settled, toKeep } from '../../shared/index.ts';
import { Chat } from './children/actor-chat/index.ts';
import { Memories } from './children/actor-memories/index.ts';
import { forgetLeftOvers, keep, operations, recover } from './effects.ts';
import { AssistantShape } from './shape.ts';
import type { Chat as ChatRow } from './shape.ts';
import {
  asksBut,
  asksWithout,
  awakeChats,
  computersFor,
  findAsk,
  isAtRest,
  isKeptArchived,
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
    archivedAt: null,
    problem: null,
  })),
  latest: latestWith(model.latest, chatId),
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
        RenameAsked: ({ chatId, title }, { model }) => ({
          model: asked(model, chatId, () => ({ title })),
        }),
        ChangeAsked: ({ chatId, settings }, { model }) => ({
          model: asked(model, chatId, () => ({ settings })),
        }),
        UseAppsAsked: ({ chatId, without }, { model }) => ({
          model: asked(model, chatId, () => ({ without })),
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
        Decided: ({ chatId, askId, isYes }, { model }) => {
          const found = findAsk(model, { chatId, askId });
          if (found === undefined || found.answer !== null) return {};
          return {
            model: {
              asks: model.asks.map((one) =>
                one === found ? { ...one, answer: isYes } : one,
              ),
            },
          };
        },
        ArchiveAsked: ({ chatId, at }, { model }) => ({
          model: {
            ...asked(model, chatId, () => ({ archivedAt: at })),
            asks: asksWithout(model, chatId),
          },
        }),
        UnarchiveAsked: ({ chatId }, { model }) => ({
          model: asked(model, chatId, () => ({ archivedAt: null })),
        }),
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
        forgetLeftOvers: { run: forgetLeftOvers },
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
            computers: computersFor(props.computers, row),
            agentId: row.agentId,
            settings: row.settings,
            prompts: keptPrompts(model, row),
            session: row.session,
            isArchived: isKeptArchived(model, row),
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
