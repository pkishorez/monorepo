import type { ReplicaResult } from '@kestack/replica-toolkit';
import type { AgentSeen, ChatSeen } from '../../../../replica/index.ts';

type Read<A> = ReplicaResult<A, { readonly message: string }>;

interface Agents {
  readonly data: {
    readonly agents: {
      readonly value: Read<{ readonly agents: ReadonlyArray<AgentSeen> }>;
    };
  };
}

interface Chats<A extends ChatSeen> {
  readonly data: {
    readonly chats: { readonly value: Read<ReadonlyArray<A>> };
  };
}

export const agentsSeen = ({
  data,
}: Agents): ReadonlyArray<AgentSeen> | null => {
  const read = data.agents.value;
  return read._tag === 'Pending' ? null : (read.value?.agents ?? null);
};

export const agentOf = (seen: Agents, agentId: string) =>
  agentsSeen(seen)?.find((agent) => agent.agentId === agentId) ?? null;

export const chatsSeen = <A extends ChatSeen>({
  data,
}: Chats<A>): ReadonlyArray<A> => {
  const read = data.chats.value;
  return read._tag === 'Pending' ? [] : (read.value ?? []);
};

export const chatSeen = <A extends ChatSeen>(seen: Chats<A>, which: string) =>
  chatsSeen(seen).find(({ chatId }) => chatId === which) ?? null;
