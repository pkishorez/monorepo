import { Option, Schema } from 'effect';
import { ScheduledAnswer } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { ShownCards } from '@kestack/connect-contracts/cards';
import type { Chat, ChatItem } from '@kestack/ai-toolkit/projection';
import { MemorySeen } from '../../../../../../../../replica/index.ts';
import type { ChatSeen } from '../../../../../../../../replica/index.ts';
import type { YourApp } from '../../../../../shared/index.ts';

export type QuestionItem = Extract<ChatItem, { readonly type: 'question' }>;

type Apps = ReadonlyArray<Pick<YourApp, 'id' | 'name'>>;

type Ask = ChatSeen['asks'][number];

interface Step {
  readonly id: string;
  readonly title: string;
  readonly isFailed: boolean;
}

export type Line = { readonly key: string } & (
  | { readonly kind: 'Said'; readonly text: string }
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
    }
  | { readonly kind: 'Steps'; readonly steps: ReadonlyArray<Step> }
  | { readonly kind: 'Asked'; readonly item: QuestionItem }
  | { readonly kind: 'Ask'; readonly ask: Ask }
  | { readonly kind: 'Planned'; readonly planned: typeof ScheduledAnswer.Type }
  | { readonly kind: 'Remembered'; readonly memory: typeof MemorySeen.Type }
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
  cancelled: 'Stopped.',
  interrupted: 'Connect restarted before this was done.',
  failed: 'The agent gave up before this was done.',
} as const;

const CONNECT = 'connect';

const OWN_TOOLS = {
  schedule: 'Schedule something',
  schedules: 'Look at what is scheduled',
  reschedule: 'Change what is scheduled',
  unschedule: 'Remove something scheduled',
  remember: 'Remember something',
  forget: 'Forget something',
  local_apps: 'Look at your Local Apps',
  add_app: 'Add a Local App',
  reload_app: 'Build a Local App',
} as const;

const isOwn = (tool: string): tool is keyof typeof OWN_TOOLS =>
  tool in OWN_TOOLS;

const readPlanned = Schema.decodeUnknownOption(
  Schema.fromJsonString(ScheduledAnswer),
);

const readMemory = Schema.decodeUnknownOption(
  Schema.fromJsonString(MemorySeen),
);

const readShown = Schema.decodeUnknownOption(Schema.fromJsonString(ShownCards));

export const promptKey = (index: number) => `prompt/${index}`;

export const nameOf = (apps: Apps, app: string) =>
  apps.find(({ id }) => id === app)?.name ?? app;

type ToolItem = Extract<ChatItem, { readonly type: 'tool' }>;

const toolTitle = ({ tool }: ToolItem, apps: Apps) => {
  if (tool.kind !== 'mcp' || tool.server !== CONNECT) return tool.title;
  if (isOwn(tool.tool)) return OWN_TOOLS[tool.tool];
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
  switch (tool) {
    case 'schedule':
    case 'reschedule':
    case 'unschedule':
      return Option.getOrNull(
        Option.map(readPlanned(answer), (planned) => ({
          key: item.id,
          kind: 'Planned',
          planned,
        })),
      );
    case 'remember':
    case 'forget':
      return Option.getOrNull(
        Option.map(readMemory(answer), (memory) => ({
          key: item.id,
          kind: 'Remembered',
          memory,
        })),
      );
    default:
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
  }
};

const cardId = (line: Line) => {
  switch (line.kind) {
    case 'Planned':
      return line.planned.scheduleId;
    case 'Remembered':
      return line.memory.memoryId;
    default:
      return null;
  }
};

const withNewestCards = (lines: ReadonlyArray<Line>): ReadonlyArray<Line> => {
  const newest = new Map(lines.map((line) => [cardId(line), line.key]));
  return lines.filter((line) => {
    const id = cardId(line);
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
): ReadonlyArray<Line> => {
  const lines: Array<Line> = [];
  const isWorking = status === 'Working';
  const last = items.at(-1);
  let steps: Array<Step> | null = null;
  let said = 0;
  const say = (text: string, at: number, due: number | null) => {
    const key = promptKey(said);
    said += 1;
    lines.push(
      due === null
        ? { key, kind: 'Said', text }
        : { key, kind: 'Run', text, due, at },
    );
  };
  for (const item of items) {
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
        });
        break;
      case 'question':
        steps = null;
        lines.push({ key: item.id, kind: 'Asked', item });
        break;
      case 'end':
        steps = null;
        if (item.status !== 'completed')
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
  for (const prompt of waiting) say(prompt.text, prompt.at, prompt.due);
  for (const ask of asks)
    lines.push({ key: `ask/${ask.askId}`, kind: 'Ask', ask });
  const newest = lines.at(-1);
  if (isWorking && !(newest?.kind === 'Reply' && newest.isWriting))
    lines.push({
      key: 'doing',
      kind: 'Doing',
      text: waiting.length > 0 ? 'Starting…' : doing(last, apps),
      since: workingSince(items, waiting[0]),
    });
  return withOldFolded(withNewestCards(lines));
};
