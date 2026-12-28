import { View } from '@kestack/kabuki/react';
import { MessagesOfChat } from '../../../../../../../replica/index.ts';
import { there } from '../../shared/index.ts';
import { answerChat, stopChat } from './effects.ts';
import { ChatShape } from './shape.ts';
import { canSend, isRunning, nextPrompt } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Chat = ChatShape.build({
  init: () => ({
    model: { pinned: null, answered: [], refused: null },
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
    RenameAsked: ({ title }) => ({ emit: { _tag: 'Renamed', title } }),
    RemoveAsked: () => ({ emit: { _tag: 'Removed' } }),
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
