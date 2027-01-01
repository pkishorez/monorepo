import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  AgentSeen,
  ChatSeen,
  MemorySeen,
  ScheduleSeen,
} from '../../../../../../replica/index.ts';
import {
  agentsSeen,
  chatsSeen,
  firstNeedsSignIn,
} from '../../../shared/index.ts';
import { whenLine } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { AssistantShape, Removed } from '../shape.ts';

type Self = InstanceOf<typeof AssistantShape>;

type Seen = Pick<Self, 'data'>;

export const schedulesSeen = ({
  data,
}: Seen): ReadonlyArray<ScheduleSeen> | null => {
  const read = data.schedules.value;
  return read._tag === 'Pending' ? null : (read.value?.schedules ?? null);
};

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
    case 'Schedule':
      return removed.schedule.scheduleId;
    case 'Memory':
      return removed.memory.memoryId;
  }
};

export const removedLine = (removed: Removed) => {
  switch (removed._tag) {
    case 'Chat':
      return removed.hadSchedules
        ? 'The chat is removed. What it scheduled goes on.'
        : `“${removed.chat.title}” is removed.`;
    case 'Schedule':
      return `“${removed.schedule.what}” is not scheduled any more.`;
    case 'Memory':
      return `“${removed.memory.text}” is forgotten.`;
  }
};

export const scheduleLine = ({ state, when }: ScheduleSeen) => {
  switch (state) {
    case 'On':
      return whenLine(when);
    case 'Paused':
      return `Paused · ${whenLine(when)}`;
    case 'Done':
      return 'Done';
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

export const needsSignIn = (seen: Seen) =>
  firstNeedsSignIn(agentsSeen(seen) ?? []);

export const chatLine = (
  { status, problem }: ChatSeen,
  agent: AgentSeen | null,
) => {
  if (status === 'Waiting') return 'Waiting for your answer';
  if (status === 'Working') return 'Working…';
  return problem ?? agent?.name ?? 'Its agent was removed';
};
