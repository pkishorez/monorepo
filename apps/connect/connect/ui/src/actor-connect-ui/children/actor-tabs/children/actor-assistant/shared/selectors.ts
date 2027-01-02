import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  AgentSeen,
  ChatSeen,
  MemorySeen,
} from '../../../../../../replica/index.ts';
import { agentsSeen, chatsSeen, noneSignedIn } from '../../../shared/index.ts';
import type { AssistantShape, Removed } from '../shape.ts';

type Self = InstanceOf<typeof AssistantShape>;

type Seen = Pick<Self, 'data'>;

export const memoriesSeen = ({
  data,
}: Seen): ReadonlyArray<MemorySeen> | null => {
  const read = data.memories.value;
  return read._tag === 'Pending' ? null : (read.value?.memories ?? null);
};

export const removedId = (removed: Removed) => {
  switch (removed._tag) {
    case 'Chat':
      return removed.chat.chatId;
    case 'Memory':
      return removed.memory.memoryId;
  }
};

export const removedLine = (removed: Removed) => {
  switch (removed._tag) {
    case 'Chat':
      return `“${removed.chat.title}” is removed.`;
    case 'Memory':
      return `“${removed.memory.text}” is forgotten.`;
  }
};

export const chatsRead = ({ data }: Seen) => data.chats.value;

export const listedNow = (seen: Seen) => {
  const read = chatsRead(seen);
  return read._tag === 'Success' && !read.fetching && !read.stale
    ? [
        read.value
          .map(({ chatId }) => chatId)
          .toSorted()
          .join(' '),
      ]
    : [];
};

export const needsAnswer = (seen: Seen) =>
  chatsSeen(seen).some(({ status }) => status === 'Waiting');

export const needsSignIn = (seen: Seen) => noneSignedIn(agentsSeen(seen) ?? []);

export const chatLine = (
  { status, problem }: ChatSeen,
  agent: AgentSeen | null,
) => {
  if (status === 'Waiting') return 'Waiting for your answer';
  if (status === 'Working') return 'Working…';
  return problem ?? agent?.name ?? 'Its account was removed';
};
