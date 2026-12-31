import { View } from '@kestack/kabuki/react';
import {
  AddAskedApp,
  ChangeChat,
  DecideAsk,
  MessagesOfChat,
  UseApp,
} from '../../../../../../../replica/index.ts';
import { there } from '../../shared/index.ts';
import { answerChat, showCard, stopChat } from './effects.ts';
import { ChatShape } from './shape.ts';
import {
  canSend,
  isRunning,
  liveCards,
  liveKey,
  nextPrompt,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const CHANGED = {
  done: () => ({ _tag: 'Changed' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotChanged', why: message }) as const,
};

export const Chat = ChatShape.build({
  init: () => ({
    model: {
      pinned: null,
      answered: [],
      refused: null,
      enlarged: null,
      cards: {},
    },
    state: { _tag: 'Still' },
  }),
  data: {
    messages: MessagesOfChat.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
      chat: props.chatId,
    })),
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    SendAsked: ({ promptId, text }, self) =>
      canSend(self.props)
        ? {
            model: { refused: null, pinned: nextPrompt(self) },
            emit: { _tag: 'Said', promptId, text },
          }
        : {},
    RetryAsked: ({ promptId }, self) =>
      canSend(self.props)
        ? {
            model: { refused: null, pinned: nextPrompt(self) },
            emit: { _tag: 'Retried', promptId },
          }
        : {},
    DropAsked: ({ promptId }) => ({ emit: { _tag: 'Dropped', promptId } }),
    AnswerAsked: ({ request, reply }, { props, model }) => {
      const at = there(props);
      return at === null || model.answered.includes(request)
        ? {}
        : {
            model: {
              refused: null,
              answered: [...model.answered, request],
            },
            command: answerChat({
              address: at.address,
              key: at.key,
              chatId: props.chatId,
              request,
              reply,
            }),
          };
    },
    Answered: () => ({}),
    NotAnswered: ({ request, why }, { model }) => ({
      model: {
        refused: why,
        answered: model.answered.filter((one) => one !== request),
      },
    }),
    SettingsChosen: ({ settings }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: { refused: null },
            command: ChangeChat.run(
              { ...at, chatId: props.chatId, settings },
              CHANGED,
            ),
          };
    },
    AppSwitched: ({ app, isOn }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: { refused: null },
            command: UseApp.run(
              { ...at, chatId: props.chatId, app, isOn },
              CHANGED,
            ),
          };
    },
    DecideAsked: ({ askId, isYes, when }, { props }) => {
      const at = there(props);
      const ask = props.chat?.asks.find((one) => one.askId === askId);
      if (at === null || ask === undefined) return {};
      const which = { ...at, chatId: props.chatId, askId };
      return {
        model: { refused: null },
        command:
          isYes && ask._tag === 'AddApp'
            ? AddAskedApp.run(
                {
                  ...which,
                  app: ask.app,
                  folder: ask.folder,
                  isNew: ask.isNew,
                },
                CHANGED,
              )
            : DecideAsk.run({ ...which, isYes, when }, CHANGED),
      };
    },
    CardEnlarged: ({ card }) => ({ model: { enlarged: card } }),
    CardClosed: () => ({ model: { enlarged: null } }),
    CardSized: ({ card, height }, { model: { cards } }) => ({
      model: {
        cards: {
          ...cards,
          [card]: { shown: cards[card]?.shown ?? null, height },
        },
      },
    }),
    CardRead: ({ card, shown }, { model: { cards } }) => ({
      model: {
        cards: {
          ...cards,
          [card]: { height: cards[card]?.height ?? 0, shown },
        },
      },
    }),
    Changed: () => ({}),
    NotChanged: ({ why }) => ({ model: { refused: why } }),
    RenameAsked: ({ title }) => ({ emit: { _tag: 'Renamed', title } }),
    RemoveAsked: () => ({ emit: { _tag: 'Removed' } }),
    ScheduleChangeAsked: ({ scheduleId, change }) => ({
      model: { refused: null },
      emit: { _tag: 'ScheduleChanged', scheduleId, change },
    }),
    ScheduleRemoveAsked: ({ scheduleId }) => ({
      model: { refused: null },
      emit: { _tag: 'ScheduleRemoved', scheduleId },
    }),
    ForgetAsked: ({ memoryId }) => ({
      model: { refused: null },
      emit: { _tag: 'Forgotten', memoryId },
    }),
    UndoAsked: () => ({
      model: { refused: null },
      emit: { _tag: 'Undone' },
    }),
  },
  workers: {
    card: { each: (self) => liveCards(self).map(liveKey), run: showCard },
  },
  states: {
    Still: {
      on: {
        StopAsked: (_, { props }) => {
          const at = there(props);
          return at === null || !isRunning(props)
            ? {}
            : {
                model: { refused: null },
                state: { _tag: 'Stopping' },
                command: stopChat({
                  address: at.address,
                  key: at.key,
                  chatId: props.chatId,
                }),
              };
        },
      },
    },
    Stopping: {
      on: {
        Stopped: () => ({ state: { _tag: 'Still' } }),
        NotStopped: ({ why }) => ({
          model: { refused: why },
          state: { _tag: 'Still' },
        }),
      },
    },
  },
});

export const ChatView = View.make(Chat, (self) => <Body {...self} />);
