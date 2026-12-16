import { Effect, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import type { AnyAction } from '@kestack/connect-plugin-contract';
import {
  AgentChoices,
  type AnyCard,
  ChatList,
  ChatLog,
} from '../../../shared/index.js';
import {
  ChatShape,
  closingUpdates,
  closingWorkers,
  init,
  type Loaders,
  refusedUpdates,
  sendingUpdates,
  sendingWorkers,
  startingUpdates,
  updates,
  workersOf,
} from './logic/index.js';
import { Body } from './view/index.js';

// @internal
export const chatOf = (options: {
  readonly actions: ReadonlyArray<AnyAction>;
  readonly cards: ReadonlyMap<string, AnyCard>;
}) => {
  const { actions, cards } = options;
  const loaders: Loaders = new Map(
    [...cards].flatMap(([action, { load }]) =>
      load === undefined ? [] : [[action, load] as const],
    ),
  );
  const inputs = new Map(actions.map((action) => [action.name, action.input]));
  const inputOf = (action: string) => inputs.get(action);
  const Chat = ChatShape.build({
    init,
    on: updates,
    workers: workersOf(loaders),
    data: {
      log: {
        args: ({ model }) => model.current,
        read: ({ args, set }) =>
          args === null
            ? Effect.void
            : Stream.runForEach(ChatLog.effect.stream(args), set),
      },
      chats: ChatList.read(() => ({})),
      choices: AgentChoices.read(() => ({})),
    },
    states: {
      Starting: { on: startingUpdates },
      Sending: { on: sendingUpdates, workers: sendingWorkers },
      Refused: { on: refusedUpdates },
      Closing: { on: closingUpdates, workers: closingWorkers },
    },
  });
  const ChatView = View.make(Chat, (self) => (
    <Body {...self} cards={cards} inputOf={inputOf} />
  ));
  return { Chat, ChatView };
};
