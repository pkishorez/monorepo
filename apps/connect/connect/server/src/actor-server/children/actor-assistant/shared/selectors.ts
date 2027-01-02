import { interrupted } from '@kestack/ai-toolkit/agent';
import type { Session } from '@kestack/ai-toolkit/projection';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  ChatSeen,
  ChatStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { NamedComputer } from '../../../shared/index.ts';
import type { AssistantShape, Chat } from '../shape.ts';

type Model = InstanceOf<typeof AssistantShape>['model'];

const KEPT_AWAKE = 3;

const LONGEST_TITLE = 60;

export const isAtRest = (session: Session | null) =>
  session === null || interrupted(session, 0).length === 0;

export const isResting = (
  chat: Pick<Chat, 'prompts' | 'session'> | undefined,
) =>
  chat === undefined || (chat.prompts.length === 0 && isAtRest(chat.session));

export const titleFor = (text: string) => {
  const line = text.trim().split('\n')[0] ?? '';
  return line.length > LONGEST_TITLE
    ? `${line.slice(0, LONGEST_TITLE - 1).trimEnd()}…`
    : line;
};

export const newChat = ({
  chatId,
  agentId,
  settings,
  without,
  prompt,
}: Pick<Chat, 'chatId' | 'agentId' | 'settings' | 'without'> & {
  readonly prompt: Chat['prompts'][number];
}): Chat => ({
  chatId,
  list: 'all',
  title: titleFor(prompt.text) || (prompt.files[0]?.name ?? ''),
  agentId,
  settings,
  without,
  startedAt: prompt.at,
  saidAt: prompt.at,
  archivedAt: null,
  removedAt: null,
  prompts: [prompt],
  begun: null,
  session: null,
  problem: null,
});

export const put = (
  chats: ReadonlyArray<Chat>,
  chat: Chat,
): ReadonlyArray<Chat> =>
  chats.some(({ chatId }) => chatId === chat.chatId)
    ? chats.map((one) => (one.chatId === chat.chatId ? chat : one))
    : [...chats, chat];

export const latestWith = (latest: ReadonlyArray<string>, chatId: string) =>
  [chatId, ...latest.filter((one) => one !== chatId)].slice(0, KEPT_AWAKE);

export const seenPrompts = (
  chat: Pick<Chat, 'begun' | 'prompts'> | undefined,
) => [chat?.begun ?? [], chat?.prompts ?? []].flat();

export const liveChats = ({ chats }: Pick<Model, 'chats'>) =>
  chats.filter(({ removedAt }) => removedAt === null);

const isNew = ({ keeping }: Pick<Model, 'keeping'>, { chatId }: Chat) =>
  keeping[chatId]?.before === null;

export const awakeChats = (model: Model) =>
  liveChats(model).filter(
    (chat) =>
      !isNew(model, chat) &&
      (!isResting(chat) ||
        (chat.archivedAt === null && model.latest.includes(chat.chatId))),
  );

export const isKeptArchived = ({ keeping }: Model, chat: Chat) =>
  (keeping[chat.chatId]?.before ?? chat).archivedAt !== null;

export const computersFor = (
  computers: ReadonlyArray<NamedComputer>,
  { without }: Pick<Chat, 'without'>,
): ReadonlyArray<NamedComputer> =>
  computers.map((computer) => ({
    ...computer,
    apps: computer.apps.filter((app) => !without.includes(app)),
  }));

export const keptPrompts = ({ keeping }: Model, { chatId, prompts }: Chat) => {
  const before = keeping[chatId]?.before;
  return before === undefined
    ? prompts
    : prompts.filter(({ promptId }) =>
        before?.prompts.some((one) => one.promptId === promptId),
      );
};

type Asks = Pick<Model, 'asks'>;

interface OneAsk {
  readonly chatId: string;
  readonly askId: string;
}

export const findAsk = ({ asks }: Asks, { chatId, askId }: OneAsk) =>
  asks.find((one) => one.chatId === chatId && one.ask.askId === askId);

export const asksBut = ({ asks }: Asks, { chatId, askId }: OneAsk) =>
  asks.filter((one) => one.chatId !== chatId || one.ask.askId !== askId);

export const asksWithout = ({ asks }: Asks, chatId: string) =>
  asks.filter((ask) => ask.chatId !== chatId);

const openAsks = (
  { asks }: Asks,
  { chatId, session }: Chat,
): ChatSeen['asks'] => [
  ...(session?.questions ?? []).map((question) => ({
    _tag: 'Question' as const,
    askId: question.request,
    question,
  })),
  ...asks.flatMap((one) =>
    one.chatId === chatId && one.answer === null ? [one.ask] : [],
  ),
];

const statusOf = (model: Asks, chat: Chat): ChatStatus => {
  const { prompts, session } = chat;
  if (session?.status === 'waiting' || openAsks(model, chat).length > 0)
    return 'Waiting';
  return prompts.length > 0 ||
    session?.status === 'working' ||
    session?.status === 'starting'
    ? 'Working'
    : 'Resting';
};

const doingOf = (
  model: Asks,
  chat: Chat,
): Pick<ChatSeen, 'status' | 'jobs' | 'asks'> =>
  chat.archivedAt === null
    ? {
        status: statusOf(model, chat),
        jobs: chat.session?.jobs.length ?? 0,
        asks: openAsks(model, chat),
      }
    : { status: 'Resting', jobs: 0, asks: [] };

const keptChats = ({ chats, keeping }: Model) =>
  chats.flatMap((chat) => {
    const kept = keeping[chat.chatId];
    return (kept === undefined ? chat : kept.before) ?? [];
  });

export const seenChats = (model: Model): ReadonlyArray<ChatSeen> =>
  liveChats({ chats: keptChats(model) })
    .toSorted((one, other) => other.saidAt - one.saidAt)
    .map((chat) => ({
      chatId: chat.chatId,
      title: chat.title,
      agentId: chat.agentId,
      saidAt: chat.saidAt,
      isArchived: chat.archivedAt !== null,
      ...doingOf(model, chat),
      problem: chat.problem,
      prompts: seenPrompts(chat),
      settings: chat.settings,
      without: chat.without,
    }));
