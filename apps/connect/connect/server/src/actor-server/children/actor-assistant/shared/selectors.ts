import { interrupted } from '@kestack/ai-toolkit/agent';
import type { Session } from '@kestack/ai-toolkit/projection';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  ChatSeen,
  ChatStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { Ask, AssistantShape, Chat } from '../shape.ts';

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
      (chat.prompts.length > 0 ||
        !isAtRest(chat.session) ||
        model.latest.includes(chat.chatId)),
  );

export const keptPrompts = ({ keeping }: Model, { chatId, prompts }: Chat) => {
  const before = keeping[chatId]?.before;
  return before === undefined
    ? prompts
    : prompts.filter(({ promptId }) =>
        before?.prompts.some((one) => one.promptId === promptId),
      );
};

type Asks = Pick<Model, 'asks'>;

export const findAsk = (
  { asks }: Asks,
  { chatId, askId }: Pick<Ask, 'askId' | 'chatId'>,
) => asks.find((ask) => ask.chatId === chatId && ask.askId === askId);

export const asksBut = (
  { asks }: Asks,
  { chatId, askId }: Pick<Ask, 'askId' | 'chatId'>,
) => asks.filter((ask) => ask.chatId !== chatId || ask.askId !== askId);

export const asksWithout = ({ asks }: Asks, chatId: string) =>
  asks.filter((ask) => ask.chatId !== chatId);

const openAsks = ({ asks }: Asks, { chatId }: Chat) =>
  asks.flatMap(({ answer, ...ask }) =>
    ask.chatId === chatId && answer === null
      ? [
          {
            askId: ask.askId,
            app: ask.app,
            computer: ask.computer,
            question: ask.question,
          },
        ]
      : [],
  );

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
      status: statusOf(model, chat),
      problem: chat.problem,
      prompts: seenPrompts(chat),
      without: chat.without,
      asks: openAsks(model, chat),
    }));
