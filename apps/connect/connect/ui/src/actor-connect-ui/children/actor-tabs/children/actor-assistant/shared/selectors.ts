import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  AgentSeen,
  ChatSeen,
  MemorySeen,
  ScheduleSeen,
} from '../../../../../../replica/index.ts';
import { firstNeedsSignIn } from '../../../shared/index.ts';
import type { YourApp } from '../../../shared/index.ts';
import { whenLine } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { AssistantShape, Removed } from '../shape.ts';

type Self = InstanceOf<typeof AssistantShape>;

type Seen = Pick<Self, 'data'>;

export const agentsSeen = ({ data }: Seen): ReadonlyArray<AgentSeen> | null => {
  const read = data.agents.value;
  return read._tag === 'Pending' ? null : (read.value?.agents ?? null);
};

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

export const chatsSeen = (seen: Seen): ReadonlyArray<ChatSeen> => {
  const read = chatsRead(seen);
  return read._tag === 'Pending' ? [] : (read.value ?? []);
};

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

export const nowThere = (self: Seen & Pick<Self, 'model'>) => {
  const read = chatsRead(self);
  const there = (read._tag === 'Pending' ? [] : (read.value ?? []))
    .filter(({ $sync }) => $sync.status === 'synced')
    .flatMap(({ prompts }) => prompts.map(({ promptId }) => promptId));
  return self.model.unsent
    .map(({ promptId }) => promptId)
    .filter((promptId) => there.includes(promptId));
};

export const chatSeen = (seen: Seen, which: string) =>
  chatsSeen(seen).find(({ chatId }) => chatId === which) ?? null;

export const needsAnswer = (seen: Seen) =>
  chatsSeen(seen).some(({ status }) => status === 'Waiting');

export const needsSignIn = (seen: Seen) =>
  firstNeedsSignIn(agentsSeen(seen) ?? []);

export const agentOf = (seen: Seen, agentId: string) =>
  agentsSeen(seen)?.find((agent) => agent.agentId === agentId) ?? null;

export const agentForNew = (self: Seen & Pick<Self, 'model'>) => {
  const agents = agentsSeen(self) ?? [];
  return (
    agents.find(({ agentId }) => agentId === self.model.agentId) ??
    agents.find(({ isFirst }) => isFirst) ??
    agents[0] ??
    null
  );
};

export const notReady = ({ name, status }: AgentSeen, computer: string) => {
  switch (status?._tag) {
    case undefined:
    case 'Ready':
      return null;
    case 'NotInstalled':
      return `${name} isn’t installed on ${computer} yet.`;
    case 'SignedOut':
      return `${name} isn’t signed in on ${computer}.`;
    case 'Failed':
      return `${name} doesn’t answer on ${computer}.`;
  }
};

export const chatLine = (
  { status, problem }: ChatSeen,
  agent: AgentSeen | null,
) => {
  if (status === 'Waiting') return 'Waiting for your answer';
  if (status === 'Working') return 'Working…';
  return problem ?? agent?.name ?? 'Its agent was removed';
};

export const usesLine = (
  agent: string | null,
  apps: ReadonlyArray<Pick<YourApp, 'id' | 'name'>>,
  without: ReadonlyArray<string>,
) => {
  const used = apps.filter(({ id }) => !without.includes(id));
  const names =
    used.length > 2
      ? `${used.length} Apps`
      : used.map(({ name }) => name).join(', ');
  return [
    agent ?? 'No agent',
    ...(apps.length === 0 ? [] : [names === '' ? 'no Apps' : names]),
  ].join(' · ');
};
