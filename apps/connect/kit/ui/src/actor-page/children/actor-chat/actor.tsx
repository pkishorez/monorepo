import { View } from '@kestack/kabuki/react';
import type { AnyAction } from '@kestack/connect-plugin-contract';
import type { AnyCard } from '../../../shared/index.js';
import {
  ChatShape,
  closingUpdates,
  closingWorkers,
  init,
  type Loaders,
  refusedUpdates,
  sendingUpdates,
  startingUpdates,
  updates,
  workersOf,
} from './logic/index.js';
import { Body } from './view/index.js';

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
    states: {
      Starting: { on: startingUpdates },
      Sending: { on: sendingUpdates },
      Refused: { on: refusedUpdates },
      Closing: { on: closingUpdates, workers: closingWorkers },
    },
  });
  const ChatView = View.make(Chat, (self) => (
    <Body {...self} cards={cards} inputOf={inputOf} />
  ));
  return { Chat, ChatView };
};
