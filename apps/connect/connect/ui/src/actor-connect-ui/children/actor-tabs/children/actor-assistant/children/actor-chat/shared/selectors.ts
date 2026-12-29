import { momentLine } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { view } from '@kestack/ai-toolkit/projection';
import type { Message } from '@kestack/ai-toolkit/projection';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  awayLine,
  linkTo,
  reachOf,
} from '../../../../../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { isBegun, promptKey } from './lines.ts';

type Self = InstanceOf<typeof ChatShape>;

export const messagesOf = ({
  data,
}: Pick<Self, 'data'>): ReadonlyArray<Message> => {
  const read = data.messages.value;
  return read._tag === 'Pending'
    ? []
    : (read.value ?? []).map(({ message }) => message);
};

export const duesIn = ({
  data,
}: Pick<Self, 'data'>): ReadonlyMap<string, number> => {
  const read = data.messages.value;
  return new Map(
    (read._tag === 'Pending' ? [] : (read.value ?? [])).flatMap(({ id, due }) =>
      due === null ? [] : [[id, due] as const],
    ),
  );
};

const LATE = 5 * 60 * 1000;

export const ranLine = (due: number, at: number) =>
  at - due > LATE
    ? `${momentLine(new Date(due))} · done late, ${momentLine(new Date(at))}`
    : momentLine(new Date(due));

export const isRunning = ({ chat }: Self['props']) =>
  chat !== null && chat.status !== 'Resting';

export const closedWhy = ({
  connections,
  computer,
  agent,
  hasAgents,
}: Self['props']) => {
  if (agent === null && hasAgents)
    return `The agent of this chat was removed from ${computer.name}. Start a new chat.`;
  return linkTo(connections, computer) === 'Connecting'
    ? null
    : awayLine(connections, computer);
};

export const canSend = (props: Self['props']) =>
  props.chat !== null && !isRunning(props) && reachOf(props) !== null;

export const nextPrompt = (self: Pick<Self, 'data' | 'props'>) => {
  const { items } = view(messagesOf(self));
  const waiting = (self.props.chat?.prompts ?? []).filter(
    (prompt) => !isBegun(prompt, items),
  );
  return promptKey(
    items.filter(({ type }) => type === 'prompt').length + waiting.length,
  );
};
