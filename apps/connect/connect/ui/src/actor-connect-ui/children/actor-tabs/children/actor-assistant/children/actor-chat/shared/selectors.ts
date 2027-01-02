import { fileUrl } from '@kestack/connect-sdk/contract';
import { view } from '@kestack/ai-toolkit/projection';
import type { Chat, ChatAgent, Message } from '@kestack/ai-toolkit/projection';
import type { InstanceOf } from '@kestack/kabuki/types';
import { appOn, appServer } from '../../../../../../../shared/index.ts';
import { appName, withAgents, within } from '../../../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { linesOf, linesOfAgent, promptKey } from './lines.ts';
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

const promptIdsIn = ({
  data,
}: Pick<Self, 'data'>): ReadonlyMap<string, string> => {
  const read = data.messages.value;
  return new Map(
    (read._tag === 'Pending' ? [] : (read.value ?? [])).flatMap(
      ({ id, promptId }) =>
        promptId === null ? [] : [[id, promptId] as const],
    ),
  );
};

const filesIn = ({ data }: Pick<Self, 'data'>) => {
  const read = data.messages.value;
  return new Map(
    (read._tag === 'Pending' ? [] : (read.value ?? [])).flatMap(
      ({ id, files }) => (files.length === 0 ? [] : [[id, files] as const]),
    ),
  );
};

const viewCache = new WeakMap<object, Chat>();

const viewIn = ({ data }: Pick<Self, 'data'>): Chat => {
  const read = data.messages.value;
  const known = viewCache.get(read);
  if (known !== undefined) return known;
  const seen = view(messagesOf({ data }));
  viewCache.set(read, seen);
  return seen;
};

const answersIn = (answers: Self['data']['answers']['value'], chatId: string) =>
  new Map(
    answers.flatMap((change) =>
      change.status === 'unreadable' || change.args.chatId !== chatId
        ? []
        : [
            [
              change.args.askId,
              {
                reply: change.args.reply,
                notSent:
                  change.status === 'failed'
                    ? (change.error?.message ?? '')
                    : null,
              },
            ] as const,
          ],
    ),
  );

interface Drawn {
  readonly chat: Self['props']['chat'];
  readonly unsent: Self['props']['unsent'];
  readonly answers: Self['data']['answers']['value'];
  readonly lines: ReadonlyArray<Line>;
}

const linesCache = new WeakMap<Chat, Drawn>();

export const linesIn = ({
  data,
  props: { chat, unsent },
}: Pick<Self, 'data' | 'props'>): ReadonlyArray<Line> => {
  if (chat === null) return [];
  const seen = viewIn({ data });
  const known = linesCache.get(seen);
  const answers = data.answers.value;
  if (
    known?.chat === chat &&
    known.unsent === unsent &&
    known.answers === answers
  )
    return known.lines;
  const lines = linesOf(
    seen,
    chat,
    unsent,
    promptIdsIn({ data }),
    filesIn({ data }),
    answersIn(answers, chat.chatId),
  );
  linesCache.set(seen, { chat, unsent, answers, lines });
  return lines;
};

interface DrawnAgent {
  readonly agents: Chat['agents'];
  readonly answers: Self['data']['answers']['value'];
  readonly lines: ReadonlyArray<Line>;
}

const agentCache = new WeakMap<ChatAgent, DrawnAgent>();

const linesInAgent = (
  self: Pick<Self, 'data' | 'props'>,
  id: string,
): ReadonlyArray<Line> => {
  const { agents } = viewIn(self);
  const agent = agents[id];
  if (agent === undefined) return [];
  const known = agentCache.get(agent);
  const answers = self.data.answers.value;
  if (known?.agents === agents && known.answers === answers) return known.lines;
  const lines = linesOfAgent(
    agent,
    agents,
    answersIn(answers, self.props.chatId),
  );
  agentCache.set(agent, { agents, answers, lines });
  return lines;
};

type AgentLine = Extract<Line, { readonly kind: 'Agent' }>;

const isLineFor =
  (id: string) =>
  (line: Line): line is AgentLine =>
    line.kind === 'Agent' && line.agent === id;

export const openAgents = (self: Pick<Self, 'data' | 'props'>) => {
  const { agents } = self.props;
  return agents.map((id, level) => {
    const above = agents[level - 1];
    const around =
      above === undefined ? linesIn(self) : linesInAgent(self, above);
    return {
      id,
      about: around.findLast(isLineFor(id)) ?? null,
      lines: linesInAgent(self, id),
    };
  });
};

export type OpenAgent = ReturnType<typeof openAgents>[number];

export const placeWith = (
  { props: { computer, chatId, inArchive } }: Pick<Self, 'props'>,
  agents: ReadonlyArray<string>,
) =>
  ({
    _tag: 'Assistant',
    computerId: computer.computerId,
    chatId,
    drawer: null,
    ...within(inArchive),
    ...withAgents(agents),
  }) as const;

type ShownLine = Extract<Line, { readonly kind: 'Shown' }>;

export const cardPlace = (
  { props }: Pick<Self, 'props'>,
  { key }: Pick<ShownLine, 'key'>,
  size: 'small' | 'large',
) => `${size} card ${key} in ${props.chatId}`;

export const liveCard = (self: Pick<Self, 'props' | 'model'>, line: Line) => {
  if (line.kind !== 'Shown' || line.shown.rows === undefined) return null;
  const isLarge = self.model.enlarged === line.key;
  if (line.isFolded && !isLarge) return null;
  const { connections, computer: here, computers } = self.props;
  const computerId = line.shown.computerId ?? here.computerId;
  const computer = computers.find((one) => one.computerId === computerId);
  const app = appOn(connections, computerId, line.app);
  if (computer === undefined || app === null) return null;
  if (appServer(connections, computer, app) === null) return null;
  return {
    line,
    computer,
    serverSha256: app.serverSha256 ?? '',
    place: cardPlace(self, line, isLarge ? 'large' : 'small'),
  };
};

const openLines = (self: Pick<Self, 'data' | 'props'>) =>
  [linesIn(self), ...openAgents(self).map(({ lines }) => lines)].flat();

export const liveCards = (self: Pick<Self, 'data' | 'props' | 'model'>) =>
  openLines(self).flatMap((line) => liveCard(self, line) ?? []);

export const liveKey = ({
  place,
  serverSha256,
}: ReturnType<typeof liveCards>[number]) => `${place} ${serverSha256}`;

export const cardSeen = (
  self: Pick<Self, 'props' | 'model'>,
  line: ShownLine,
) => {
  const { height = null, shown = null } = self.model.cards[line.key] ?? {};
  const isLive = liveCard(self, line) !== null;
  return {
    ...shownFrom(self.props, shown === null ? line : { ...line, shown }),
    name: appName(self.props.apps, line.app),
    icon: self.props.apps.find(({ id }) => id === line.app)?.icon ?? '',
    height: isLive ? height : null,
    app: line.app,
    small: cardPlace(self, line, 'small'),
    large: cardPlace(self, line, 'large'),
  };
};

export type CardSeen = ReturnType<typeof cardSeen>;

export const enlargedCard = (
  self: Pick<Self, 'data' | 'props' | 'model'>,
): CardSeen | null => {
  const { enlarged } = self.model;
  const line =
    enlarged === null
      ? undefined
      : openLines(self).find(({ key }) => key === enlarged);
  return line?.kind === 'Shown' ? cardSeen(self, line) : null;
};

export const shownFrom = (
  { apps, computer: here, computers, connections }: Self['props'],
  { app: id, shown }: ShownLine,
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
    label: `From ${appName(apps, id)}`,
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

export const openWhy = ({
  props: { unsent, computer },
  model,
}: Pick<Self, 'props' | 'model'>) => {
  const open = unsent.find(({ changeId }) => changeId === model.whyOpen);
  return open === undefined || open.saving !== 'failed'
    ? null
    : {
        title: 'This message is not sent',
        why: open.why,
        tried: `Say “${open.text}”`,
        on: computer.name,
        at: open.at,
      };
};

export const isRunning = ({ chat }: Self['props']) =>
  chat?.status === 'Working';

export const promptSent = (
  self: Pick<Self, 'data' | 'props'>,
  promptId: string,
) => {
  const key = promptKey(promptId);
  const isFirst = linesIn(self).every(
    (line) => line.kind !== 'Said' || line.key === key,
  );
  return isFirst ? null : key;
};
