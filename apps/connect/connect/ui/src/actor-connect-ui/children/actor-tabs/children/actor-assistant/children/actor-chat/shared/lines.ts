import { Equal, Option, Schema } from 'effect';
import { ShownCards } from '@kestack/connect-contracts/cards';
import type {
  Chat,
  ChatAgent,
  ChatItem,
  WorkStatus,
} from '@kestack/ai-toolkit/projection';
import type {
  ChatFile,
  ChatSeen,
} from '../../../../../../../../replica/index.ts';
import type { Unsent } from '../../../shared/index.ts';
import type { GivenAnswer, QuestionItem } from './answers.ts';
import { isOwn, ownCard } from './own-tools.ts';
import type { OwnCard } from './own-tools.ts';

const AGENT_STATUS = {
  running: 'working',
  completed: 'done',
  failed: 'failed',
  stopped: 'stopped',
} as const satisfies Record<WorkStatus, string>;

export type Line = { readonly key: string } & (
  | {
      readonly kind: 'Said';
      readonly text: string;
      readonly files: ReadonlyArray<ChatFile>;
      readonly isUnread: boolean;
      readonly saving: 'saved' | Unsent['saving'];
      readonly changeId: string | null;
    }
  | {
      readonly kind: 'Reply';
      readonly text: string;
      readonly isWriting: boolean;
      readonly isStopped: boolean;
    }
  | { readonly kind: 'Stopped' }
  | {
      readonly kind: 'Steps';
      readonly count: number;
      readonly since: number;
      readonly until: number | null;
      readonly pictures: ReadonlyArray<string>;
    }
  | {
      readonly kind: 'Agent';
      readonly agent: string | null;
      readonly name: string;
      readonly status: (typeof AGENT_STATUS)[WorkStatus];
      readonly since: number;
      readonly until: number | null;
    }
  | {
      readonly kind: 'Asked';
      readonly item: QuestionItem;
      readonly notSent: string | null;
    }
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

const THINKING = 'Thinking…';

const CONNECT = 'connect';

const readShown = Schema.decodeUnknownOption(Schema.fromJsonString(ShownCards));

export const promptKey = (id: string) => `prompt/${id}`;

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
  if (isOwn(tool)) {
    const card = ownCard(tool, answer);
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

const withNewestCards = (lines: ReadonlyArray<Line>): ReadonlyArray<Line> => {
  const newest = new Map<string, string>();
  for (const line of lines)
    if ('about' in line) newest.set(line.about, line.key);
  return newest.size === 0
    ? lines
    : lines.filter(
        (line) => !('about' in line) || newest.get(line.about) === line.key,
      );
};

const isAsked = ({ kind }: Line) => kind === 'Said';

const foldedCache = new WeakMap<Line, Line>();

const foldedOf = (line: Line): Line => {
  const known = foldedCache.get(line);
  if (known !== undefined) return known;
  const folded =
    line.kind === 'Shown' && line.shown.rows !== undefined
      ? { ...line, isFolded: true }
      : line;
  foldedCache.set(line, folded);
  return folded;
};

const withOldFolded = (lines: ReadonlyArray<Line>): ReadonlyArray<Line> => {
  const newest = lines.findLastIndex(isAsked);
  const before = lines.slice(0, Math.max(newest, 0)).findLastIndex(isAsked);
  return lines.map((line, index) =>
    line.kind === 'Shown' && index < before ? foldedOf(line) : line,
  );
};

const agentLine = (item: ChatItem, agents: Chat['agents']): Line | null => {
  const call = item.type === 'tool' ? item : null;
  const isAgent =
    item.type === 'agent' ||
    call?.agent !== undefined ||
    call?.tool.kind === 'agent';
  if (!isAgent) return null;
  const agent = agents[('agent' in item ? item.agent : null) ?? ''];
  const isAskedAgain = call !== null && agent?.call !== call.tool.id;
  const { status, began, ended } = (isAskedAgain ? null : agent) ?? {
    status: call?.status ?? 'running',
    began: undefined,
    ended: call?.ended,
  };
  return {
    key: item.id,
    kind: 'Agent',
    agent: agent?.id ?? null,
    name: agent?.title ?? call?.tool.title ?? 'Another agent',
    status: AGENT_STATUS[status],
    since: Math.max(item.at, began ?? 0),
    until: status === 'running' ? null : (ended ?? item.at),
  };
};

const problemLine = (key: string, text: string = ENDED.failed): Line => ({
  key,
  kind: 'Note',
  text,
  isProblem: true,
});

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

const isBegun = (
  prompt: ChatSeen['prompts'][number],
  items: ReadonlyArray<ChatItem>,
  promptIds: ReadonlyMap<string, string>,
) =>
  items.some((item) => {
    if (item.type !== 'prompt') return false;
    const promptId = promptIds.get(item.id);
    return promptId === undefined
      ? item.text === prompt.text && item.at >= prompt.at
      : promptId === prompt.promptId;
  });

const NO_FILES: ReadonlyArray<ChatFile> = [];

const saidLine = (
  key: string,
  text: string,
  files: ReadonlyArray<ChatFile>,
  change: Unsent | null = null,
): Line => ({
  key,
  kind: 'Said',
  text,
  files,
  isUnread: false,
  saving: change?.saving ?? 'saved',
  changeId: change?.changeId ?? null,
});

interface Turn {
  readonly items: ReadonlyArray<ChatItem>;
  readonly key: string;
  readonly files: ReadonlyArray<ChatFile>;
  readonly isWorking: boolean;
  readonly until: number | null;
}

const turnsOf = (
  items: ReadonlyArray<ChatItem>,
  promptIds: ReadonlyMap<string, string>,
  files: ReadonlyMap<string, ReadonlyArray<ChatFile>>,
  isWorking: boolean,
  until: number | null,
): ReadonlyArray<Turn> => {
  const starts = items.flatMap(({ type }, index) =>
    type === 'prompt' ? [index] : [],
  );
  const idOf = (item: ChatItem) => promptIds.get(item.id) ?? item.id;
  const turn = (from: number, to: number, key: string): Turn => ({
    items: items.slice(from, to),
    key,
    files: files.get(items[from]?.id ?? '') ?? NO_FILES,
    isWorking: isWorking && to === items.length,
    until: items[to]?.at ?? until,
  });
  return [
    turn(0, starts[0] ?? items.length, ''),
    ...starts.map((from, said) =>
      turn(
        from,
        starts[said + 1] ?? items.length,
        promptKey(idOf(items[from]!)),
      ),
    ),
  ];
};

const linesOfTurn = (
  { items, key, files, isWorking, until }: Turn,
  agents: Chat['agents'],
): ReadonlyArray<Line> => {
  let lines: Array<Line> = [];
  let steps: {
    readonly key: string;
    readonly since: number;
    count: number;
    readonly pictures: Array<string>;
  } | null = null;
  const endSteps = (at: number | null) => {
    if (steps !== null) lines.push({ ...steps, kind: 'Steps', until: at });
    steps = null;
  };
  for (const [index, item] of items.entries()) {
    const line = cardIn(item) ?? agentLine(item, agents);
    if (line !== null) {
      endSteps(item.at);
      lines.push(line);
      continue;
    }
    if (item.type === 'tool' && item.tool.kind !== 'question') {
      steps ??= { key: item.id, since: item.at, count: 0, pictures: [] };
      steps.count += 1;
      for (const { path } of item.result?.images ?? [])
        if (path !== undefined) steps.pictures.push(path);
      continue;
    }
    switch (item.type) {
      case 'prompt':
        endSteps(item.at);
        lines.push(saidLine(key, item.text, files));
        break;
      case 'text':
        if (item.channel === 'reasoning' || item.text === '') break;
        endSteps(item.at);
        lines.push({
          key: item.id,
          kind: 'Reply',
          text: item.text,
          isWriting: isWorking && index === items.length - 1,
          isStopped: false,
        });
        break;
      case 'question':
        endSteps(item.at);
        lines.push({ key: item.id, kind: 'Asked', item, notSent: null });
        break;
      case 'end':
        endSteps(item.at);
        if (item.status === 'cancelled')
          lines = [...withStop(lines, item.id, items[index - 1])];
        else if (item.status === 'failed')
          lines.push(problemLine(item.id, item.error));
        else if (item.status === 'interrupted')
          lines.push({
            key: item.id,
            kind: 'Note',
            text: item.error ?? ENDED.interrupted,
            isProblem: false,
          });
        break;
      case 'error':
        endSteps(item.at);
        lines.push(problemLine(item.id, item.message));
        break;
    }
  }
  endSteps(until);
  return lines;
};

interface DrawnTurn {
  readonly from: ReadonlyArray<unknown>;
  readonly lines: ReadonlyArray<Line>;
}

const turnCache = new WeakMap<ChatItem, DrawnTurn>();

const drawnTurn = (turn: Turn, agents: Chat['agents']): ReadonlyArray<Line> => {
  const { items, key, files, isWorking, until } = turn;
  const [first] = items;
  if (first === undefined) return [];
  const from = [
    key,
    files,
    isWorking,
    until,
    ...items,
    ...items.flatMap((item) => {
      const agent =
        'agent' in item && item.agent !== undefined
          ? agents[item.agent]
          : undefined;
      return agent === undefined
        ? []
        : [agent.title, agent.status, agent.call, agent.began, agent.ended];
    }),
  ];
  const known = turnCache.get(first);
  if (
    known?.from.length === from.length &&
    from.every((one, index) => one === known.from[index])
  )
    return known.lines;
  const lines = linesOfTurn(turn, agents).map((line, index) => {
    const before = known?.lines[index];
    return Equal.equals(before, line) ? (before as Line) : line;
  });
  turnCache.set(first, { from, lines });
  return lines;
};

const isCounting = (line: Line | undefined) =>
  (line?.kind === 'Steps' || line?.kind === 'Agent') && line.until === null;

const withDoing = (
  lines: ReadonlyArray<Line>,
  text: string,
  since: number | null,
): ReadonlyArray<Line> =>
  isCounting(lines.at(-1)) ||
  lines.some((line) => line.kind === 'Reply' && line.isWriting)
    ? lines
    : [...lines, { key: 'doing', kind: 'Doing', text, since }];

const settled = (lines: ReadonlyArray<Line>) =>
  withOldFolded(withNewestCards(lines));

const withAnswer = (
  line: Line,
  answers: ReadonlyMap<string, GivenAnswer>,
): ReadonlyArray<Line> => {
  if (line.kind !== 'Asked') return [line];
  const { item } = line;
  const given = answers.get(item.question.request);
  switch (item.status) {
    case 'answered':
      return [line];
    case 'expired':
      return given === undefined
        ? [line]
        : [
            {
              ...line,
              item: { ...item, reply: given.reply },
              notSent: given.reply === null ? null : given.notSent,
            },
          ];
    case 'open':
      return given === undefined || given.notSent !== null
        ? []
        : [
            {
              ...line,
              item: { ...item, status: 'answered', reply: given.reply },
            },
          ];
  }
};

export const linesOf = (
  { items, agents }: Pick<Chat, 'items' | 'agents'>,
  { status, prompts }: Pick<ChatSeen, 'status' | 'prompts'>,
  unsent: ReadonlyArray<Unsent>,
  promptIds: ReadonlyMap<string, string> = new Map(),
  files: ReadonlyMap<string, ReadonlyArray<ChatFile>> = new Map(),
  answers: ReadonlyMap<string, GivenAnswer> = new Map(),
): ReadonlyArray<Line> => {
  const isWorking = status === 'Working';
  const last = items.at(-1);
  const until = status === 'Resting' ? (last?.at ?? null) : null;
  const turns = turnsOf(items, promptIds, files, isWorking, until);
  const lines = turns
    .flatMap((turn) => drawnTurn(turn, agents))
    .flatMap((line) => withAnswer(line, answers));
  const waiting = prompts.filter(
    (prompt) => !isBegun(prompt, items, promptIds),
  );
  const changeOf = ({ promptId }: ChatSeen['prompts'][number]) =>
    unsent.find((one) => one.promptId === promptId) ?? null;
  for (const prompt of waiting) {
    const { promptId, text } = prompt;
    lines.push(
      saidLine(promptKey(promptId), text, prompt.files, changeOf(prompt)),
    );
  }
  for (const one of unsent)
    if (
      one.saving === 'failed' ||
      (one.saving === 'waiting' &&
        prompts.every(({ promptId }) => promptId !== one.promptId))
    )
      lines.push(saidLine(promptKey(one.promptId), one.text, one.files, one));
  const isQueued =
    isIdle(last) && waiting[0] !== undefined
      ? changeOf(waiting[0])?.saving === 'queued'
      : false;
  const isAnswering = items.some(
    (item) =>
      item.type === 'question' &&
      item.status === 'open' &&
      answers.get(item.question.request)?.notSent === null,
  );
  return settled(
    isWorking && !isQueued && !isAnswering
      ? withDoing(
          lines,
          isIdle(last) ? 'Starting…' : THINKING,
          workingSince(items, isIdle(last) ? waiting[0] : undefined),
        )
      : lines,
  );
};

const NO_ANSWERS: ReadonlyMap<string, GivenAnswer> = new Map();

const NO_PROMPT_IDS: ReadonlyMap<string, string> = new Map();

const NO_FILES_SAID: ReadonlyMap<string, ReadonlyArray<ChatFile>> = new Map();

export const linesOfAgent = (
  { items, prompt, status, began, ended, error }: ChatAgent,
  agents: Chat['agents'],
): ReadonlyArray<Line> => {
  const isWorking = status === 'running';
  const until = isWorking ? null : (ended ?? items.at(-1)?.at ?? null);
  const did = turnsOf(items, NO_PROMPT_IDS, NO_FILES_SAID, isWorking, until)
    .flatMap((turn) => drawnTurn(turn, agents))
    .flatMap((line) => withAnswer(line, NO_ANSWERS));
  const lines =
    prompt === undefined || items[0]?.type === 'prompt'
      ? did
      : [saidLine('asked', prompt, NO_FILES), ...did];
  if (status === 'failed')
    return settled([...lines, problemLine('end', error)]);
  return settled(
    isWorking
      ? withDoing(lines, THINKING, began ?? items[0]?.at ?? null)
      : lines,
  );
};

export const timeKnown = <
  Time extends { readonly since: number | null; readonly until: number | null },
>(
  { since, until }: Time,
  isHere: boolean,
) => ({ since: until === null && !isHere ? null : since, until });
