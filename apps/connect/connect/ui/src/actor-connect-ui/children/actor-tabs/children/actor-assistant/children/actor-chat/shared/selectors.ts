import { momentLine } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { fileUrl } from '@kestack/connect-sdk/contract';
import { view } from '@kestack/ai-toolkit/projection';
import type { Message } from '@kestack/ai-toolkit/projection';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  appServer,
  awayLine,
  linkTo,
  reachOf,
} from '../../../../../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { isBegun, nameOf, promptKey } from './lines.ts';
import type { Line } from './lines.ts';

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

export const shownFrom = (
  { apps, computer: here, computers, connections }: Self['props'],
  { app: id, shown }: Extract<Line, { readonly kind: 'Shown' }>,
) => {
  const { collection, cards } = shown;
  const computerId = shown.computerId ?? here.computerId;
  const app = apps.find((one) => one.id === id);
  const computer = computers.find((one) => one.computerId === computerId);
  const server =
    app === undefined || computer === undefined
      ? null
      : appServer(connections, computer, {
          id,
          serverSha256: app.released?.serverSha256 ?? null,
        });
  return {
    label: `From ${nameOf(apps, id)}`,
    isOpenable: app !== undefined,
    elsewhere:
      computerId === here.computerId
        ? null
        : (computer?.name ?? 'a Computer that was removed'),
    rows: cards.map(({ id: thing, title, line, picture }) => ({
      thing: { collection, id: thing, computerId },
      title,
      line,
      hasPicture: picture !== null,
      address:
        server === null || picture === null ? null : fileUrl(server, picture),
    })),
  };
};

export type ShownFrom = ReturnType<typeof shownFrom>;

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
