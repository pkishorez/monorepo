import { Option, Schema } from 'effect';
import { ShownCards } from '@kestack/connect-contracts/cards';
import type { Chat, ChatItem } from '@kestack/ai-toolkit/projection';
import type { ChatSeen } from '../../../../../../../../replica/index.ts';
import type { YourApp } from '../../../../../shared/index.ts';
import type { Unsent } from '../../../shared/index.ts';
import { ownTool } from './own-tools.ts';
import type { OwnCard } from './own-tools.ts';

export type QuestionItem = Extract<ChatItem, { readonly type: 'question' }>;

type Apps = ReadonlyArray<Pick<YourApp, 'id' | 'name'>>;

type Ask = ChatSeen['asks'][number];

interface Step {
  readonly id: string;
  readonly title: string;
  readonly isFailed: boolean;
}

export type Line = { readonly key: string } & (
  | {
      readonly kind: 'Said';
      readonly text: string;
      readonly isUnread: boolean;
      readonly saving: 'saved' | Unsent['saving'];
      readonly changeId: string | null;
    }
  | {
      readonly kind: 'Run';
      readonly text: string;
      readonly due: number;
      readonly at: number;
    }
  | {
      readonly kind: 'Reply';
      readonly text: string;
      readonly isWriting: boolean;
      readonly isStopped: boolean;
    }
  | { readonly kind: 'Stopped' }
  | { readonly kind: 'Steps'; readonly steps: ReadonlyArray<Step> }
  | { readonly kind: 'Asked'; readonly item: QuestionItem }
  | { readonly kind: 'Ask'; readonly ask: Ask }
  | OwnCard
  | {
      readonly kind: 'Shown';
      readonly app: string;
      readonly tool: string;
      readonly shown: ShownCards;
      readonly isFolded: boolean;
    }
  | {
      readonly kind: 'Note';
      readonly text: string;
      readonly isProblem: boolean;
    }
  | {
      readonly kind: 'Doing';
      readonly text: string;
      readonly since: number | null;
    }
);

const ENDED = {
  interrupted: 'Connect restarted before this was done.',
  failed: 'The agent gave up before this was done.',
} as const;

const CONNECT = 'connect';

const readShown = Schema.decodeUnknownOption(Schema.fromJsonString(ShownCards));

export const promptKey = (index: number) => `prompt/${index}`;

export const nameOf = (apps: Apps, app: string) =>
  apps.find(({ id }) => id === app)?.name ?? app;

type ToolItem = Extract<ChatItem, { readonly type: 'tool' }>;

const toolTitle = ({ tool }: ToolItem, apps: Apps) => {
  if (tool.kind !== 'mcp' || tool.server !== CONNECT) return tool.title;
  const own = ownTool(tool.tool);
  if (own !== null) return own.title;
  const app = apps.find(({ id }) => tool.tool.startsWith(`${id}_`));
  return app === undefined
    ? tool.title
    : `${app.name}: ${tool.tool.slice(app.id.length + 1).replaceAll('_', ' ')}`;
};

const appOf = (tool: string) => tool.slice(0, tool.indexOf('_'));

const cardIn = (item: ChatItem): Line | null => {
  if (
    item.type !== 'tool' ||
    item.status !== 'completed' ||
    item.tool.kind !== 'mcp' ||
    item.tool.server !== CONNECT
  )
    return null;
  const { tool } = item.tool;
  const answer = item.result?.output;
  const own = ownTool(tool);
  if (own !== null) {
    const card = own.card?.(answer) ?? null;
    return card === null ? null : { key: item.id, ...card };
  }
  return Option.getOrNull(
    Option.map(readShown(answer), (shown) => ({
      key: item.id,
      kind: 'Shown',
      app: appOf(tool),
      tool,
      shown,
      isFolded: false,
    })),
  );
};

const aboutOf = (line: Line) => ('about' in line ? line.about : null);

const withNewestCards = (lines: ReadonlyArray<Line>): ReadonlyArray<Line> => {
  const newest = new Map(lines.map((line) => [aboutOf(line), line.key]));
  return lines.filter((line) => {
    const id = aboutOf(line);
    return id === null || newest.get(id) === line.key;
  });
};

const isAsked = ({ kind }: Line) => kind === 'Said' || kind === 'Run';

const withOldFolded = (lines: ReadonlyArray<Line>): ReadonlyArray<Line> => {
  const newest = lines.findLastIndex(isAsked);
  const before = lines.slice(0, Math.max(newest, 0)).findLastIndex(isAsked);
  return lines.map((line, index) =>
    line.kind === 'Shown' && line.shown.rows !== undefined && index < before
      ? { ...line, isFolded: true }
      : line,
  );
};

const stepOf = (
  item: ChatItem,
  agents: Chat['agents'],
  apps: Apps,
): Step | null => {
  switch (item.type) {
    case 'tool':
      return item.tool.kind === 'question'
        ? null
        : {
            id: item.id,
            title: toolTitle(item, apps),
            isFailed: item.status === 'failed',
          };
    case 'agent':
      return {
        id: item.id,
        title: agents[item.agent]?.title ?? 'Another agent',
        isFailed: agents[item.agent]?.status === 'failed',
      };
    case 'notice':
      return { id: item.id, title: item.text, isFailed: false };
    default:
      return null;
  }
};

const withStop = (
  lines: ReadonlyArray<Line>,
  key: string,
  before: ChatItem | undefined,
): ReadonlyArray<Line> => {
  const last = lines.at(-1);
  if (last?.kind === 'Reply')
    return [...lines.slice(0, -1), { ...last, isStopped: true }];
  if (last?.kind === 'Said' && before?.type === 'prompt')
    return [...lines.slice(0, -1), { ...last, isUnread: true }];
  return [...lines, { key, kind: 'Stopped' }];
};

const isIdle = (last: ChatItem | undefined) =>
  last === undefined || last.type === 'end';

const doing = (last: ChatItem | undefined, apps: Apps) =>
  last?.type === 'tool' && last.status === 'running'
    ? toolTitle(last, apps)
    : 'Thinking…';

const workingSince = (
  items: ReadonlyArray<ChatItem>,
  waiting: ChatSeen['prompts'][number] | undefined,
) => {
  if (waiting !== undefined) return waiting.at;
  const from = items.findLastIndex(
    ({ type }) => type === 'prompt' || type === 'question',
  );
  const asked = items[from];
  return (asked?.type === 'question' ? items[from + 1] : asked)?.at ?? null;
};

export const isBegun = (
  prompt: ChatSeen['prompts'][number],
  items: ReadonlyArray<ChatItem>,
) =>
  items.some(
    (item) =>
      item.type === 'prompt' &&
      item.text === prompt.text &&
      item.at >= prompt.at,
  );

export const linesOf = (
  { items, agents }: Pick<Chat, 'items' | 'agents'>,
  { status, prompts, asks }: Pick<ChatSeen, 'status' | 'prompts' | 'asks'>,
  apps: Apps,
  dues: ReadonlyMap<string, number>,
  unsent: ReadonlyArray<Unsent>,
): ReadonlyArray<Line> => {
  let lines: Array<Line> = [];
  const isWorking = status === 'Working';
  const last = items.at(-1);
  let steps: Array<Step> | null = null;
  let said = 0;
  const say = (
    text: string,
    at: number,
    due: number | null,
    change: Unsent | null = null,
  ) => {
    const key = promptKey(said);
    said += 1;
    lines.push(
      due === null
        ? {
            key,
            kind: 'Said',
            text,
            isUnread: false,
            saving: change?.saving ?? 'saved',
            changeId: change?.changeId ?? null,
          }
        : { key, kind: 'Run', text, due, at },
    );
  };
  for (const [index, item] of items.entries()) {
    const card = cardIn(item);
    if (card !== null) {
      steps = null;
      lines.push(card);
      continue;
    }
    const step = stepOf(item, agents, apps);
    if (step !== null) {
      if (steps === null) {
        steps = [];
        lines.push({ key: item.id, kind: 'Steps', steps });
      }
      steps.push(step);
      continue;
    }
    switch (item.type) {
      case 'prompt':
        steps = null;
        say(item.text, item.at, dues.get(item.id) ?? null);
        break;
      case 'text':
        if (item.channel === 'reasoning' || item.text === '') break;
        steps = null;
        lines.push({
          key: item.id,
          kind: 'Reply',
          text: item.text,
          isWriting: isWorking && item === last,
          isStopped: false,
        });
        break;
      case 'question':
        steps = null;
        lines.push({ key: item.id, kind: 'Asked', item });
        break;
      case 'end':
        steps = null;
        if (item.status === 'cancelled')
          lines = [...withStop(lines, item.id, items[index - 1])];
        else if (item.status !== 'completed')
          lines.push({
            key: item.id,
            kind: 'Note',
            text: item.error ?? ENDED[item.status],
            isProblem: item.status === 'failed',
          });
        break;
      case 'error':
        steps = null;
        lines.push({
          key: item.id,
          kind: 'Note',
          text: item.message,
          isProblem: true,
        });
        break;
    }
  }
  const waiting = prompts.filter((prompt) => !isBegun(prompt, items));
  const changeOf = ({ promptId }: ChatSeen['prompts'][number]) =>
    unsent.find((one) => one.promptId === promptId) ?? null;
  for (const prompt of waiting)
    say(prompt.text, prompt.at, prompt.due, changeOf(prompt));
  for (const one of unsent)
    if (one.saving === 'failed') say(one.text, one.at, null, one);
  const isQueued =
    isIdle(last) && waiting[0] !== undefined
      ? changeOf(waiting[0])?.saving === 'queued'
      : false;
  for (const ask of asks)
    lines.push({ key: `ask/${ask.askId}`, kind: 'Ask', ask });
  const isWriting = lines.some(
    (line) => line.kind === 'Reply' && line.isWriting,
  );
  if (isWorking && !isWriting && !isQueued)
    lines.push({
      key: 'doing',
      kind: 'Doing',
      text: isIdle(last) ? 'Starting…' : doing(last, apps),
      since: workingSince(items, isIdle(last) ? waiting[0] : undefined),
    });
  return withOldFolded(withNewestCards(lines));
};
