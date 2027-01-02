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

export const removedWithout = (
  removed: Removed,
  id: string,
): Removed | null => {
  if (removed._tag === 'Memory')
    return removed.memory.memoryId === id ? null : removed;
  const chats = removed.chats.filter(({ chatId }) => chatId !== id);
  return chats.length === 0 ? null : { _tag: 'Chats', chats };
};

export const removedWith = (removed: Removed | null, back: Removed): Removed =>
  removed?._tag === 'Chats' && back._tag === 'Chats'
    ? { _tag: 'Chats', chats: [...removed.chats, ...back.chats] }
    : back;

export const removedLine = (removed: Removed) => {
  switch (removed._tag) {
    case 'Chats':
      return removed.chats.length === 1
        ? `“${removed.chats[0]?.title}” is archived.`
        : `${removed.chats.length} chats are archived.`;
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

export const isBusy = ({ status, jobs }: Pick<ChatSeen, 'status' | 'jobs'>) =>
  status !== 'Resting' || jobs > 0;

export const chatLine = (
  { status, jobs, problem }: ChatSeen,
  agent: AgentSeen | null,
) => {
  if (status === 'Waiting') return 'Waiting for your answer';
  if (status === 'Working') return 'Working…';
  if (jobs > 0)
    return jobs === 1 ? '1 job still running' : `${jobs} jobs still running`;
  return problem ?? agent?.name ?? 'Its account was removed';
};
