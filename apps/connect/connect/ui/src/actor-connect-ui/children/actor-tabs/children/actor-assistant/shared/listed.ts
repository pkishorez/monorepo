import type { InstanceOf } from '@kestack/kabuki/types';
import type { ChatSeen } from '../../../../../../replica/index.ts';
import { chatsSeen } from '../../../shared/index.ts';
import type { AssistantShape } from '../shape.ts';
import { isBusy } from './selectors.ts';
import { chatsShown, unsentIn } from './unsent.ts';

type Seen = Pick<InstanceOf<typeof AssistantShape>, 'data' | 'props'>;

const turnOf = (chat: ChatSeen) => {
  if (chat.status === 'Waiting') return 0;
  return isBusy(chat) ? 1 : 2;
};

export const chatsListed = (seen: Seen) =>
  chatsShown(seen)
    .filter(({ isArchived }) => !isArchived)
    .toSorted((one, other) => turnOf(one) - turnOf(other));

export const chatsFinished = (seen: Seen) =>
  chatsListed(seen).filter(
    (chat) => !isBusy(chat) && unsentIn(seen, chat.chatId).length === 0,
  );

export const chatsArchived = (seen: Parameters<typeof chatsSeen>[0]) =>
  chatsSeen(seen).filter(({ isArchived }) => isArchived);
