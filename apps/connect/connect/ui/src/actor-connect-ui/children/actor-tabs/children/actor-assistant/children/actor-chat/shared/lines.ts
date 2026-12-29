import type { Chat, ChatItem } from '@kestack/ai-toolkit/projection';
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
      readonly kind: 'Reply';
      readonly text: string;
      readonly isWriting: boolean;
    }
  | { readonly kind: 'Steps'; readonly steps: ReadonlyArray<Step> }
  | { readonly kind: 'Asked'; readonly item: QuestionItem }
  | { readonly kind: 'Ask'; readonly ask: Ask; readonly app: string }
  | {
      readonly kind: 'Note';
      readonly text: string;
      readonly isProblem: boolean;
    }
  | { readonly kind: 'Doing'; readonly text: string | null }
);

const ENDED = {
  cancelled: 'Stopped.',
  interrupted: 'Connect restarted before this was done.',
  failed: 'The agent gave up before this was done.',
} as const;

const CONNECT = 'connect';

export const promptKey = (index: number) => `prompt/${index}`;

const nameOf = (apps: Apps, app: string) =>
  apps.find(({ id }) => id === app)?.name ?? app;

type ToolItem = Extract<ChatItem, { readonly type: 'tool' }>;

const toolTitle = ({ tool }: ToolItem, apps: Apps) => {
  if (tool.kind !== 'mcp' || tool.server !== CONNECT) return tool.title;
  const app = apps.find(({ id }) => tool.tool.startsWith(`${id}_`));
  return app === undefined
    ? tool.title
    : `${app.name}: ${tool.tool.slice(app.id.length + 1).replaceAll('_', ' ')}`;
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

const doing = (last: ChatItem | undefined, apps: Apps): string | null => {
  if (last?.type === 'tool' && last.status === 'running')
    return toolTitle(last, apps);
  return last?.type === 'text' && last.channel === 'reasoning'
    ? 'Thinking…'
    : null;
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
): ReadonlyArray<Line> => {
  const lines: Array<Line> = [];
  const isWorking = status === 'Working';
  const last = items.at(-1);
  let steps: Array<Step> | null = null;
  let said = 0;
  for (const item of items) {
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
        lines.push({ key: promptKey(said), kind: 'Said', text: item.text });
        said += 1;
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
  for (const prompt of prompts)
    if (!isBegun(prompt, items)) {
      lines.push({ key: promptKey(said), kind: 'Said', text: prompt.text });
      said += 1;
    }
  for (const ask of asks)
    lines.push({
      key: `ask/${ask.askId}`,
      kind: 'Ask',
      ask,
      app: nameOf(apps, ask.app),
    });
  const newest = lines.at(-1);
  if (isWorking && !(newest?.kind === 'Reply' && newest.isWriting))
    lines.push({ key: 'doing', kind: 'Doing', text: doing(last, apps) });
  return lines;
};
