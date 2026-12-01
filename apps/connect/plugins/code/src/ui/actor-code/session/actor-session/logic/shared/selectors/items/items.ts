import type {
  Image,
  Message,
  Part,
  Result,
  Todo,
  Tool,
} from '@kestack/ai-toolkit/projection';

export type Question = Extract<Part, { readonly type: 'question' }>;

export type Call = {
  readonly tool: Tool;
  readonly at: string;
  readonly result: Result | null;
  readonly from: string | null;
  readonly agent: ReadonlyArray<Item> | null;
};

export type Step =
  | { readonly kind: 'call'; readonly key: string; readonly call: Call }
  | {
      readonly kind: 'thought';
      readonly key: string;
      readonly text: string;
      readonly streaming: boolean;
    }
  | {
      readonly kind: 'asked';
      readonly key: string;
      readonly question: Question;
    };

type Sourced = {
  readonly key: string;
  readonly sources: ReadonlyArray<object>;
};

export type Item = Sourced &
  (
    | {
        readonly kind: 'prompt';
        readonly text: string;
        readonly images: ReadonlyArray<Image>;
        readonly steered: boolean;
      }
    | {
        readonly kind: 'text';
        readonly text: string;
        readonly streaming: boolean;
      }
    | { readonly kind: 'work'; readonly steps: ReadonlyArray<Step> }
    | { readonly kind: 'plan'; readonly todos: ReadonlyArray<Todo> }
    | {
        readonly kind: 'aside';
        readonly question: string;
        readonly answer: string;
        readonly error: string | null;
      }
    | {
        readonly kind: 'end';
        readonly id: string;
        readonly status: 'completed' | 'cancelled' | 'failed';
        readonly error: string | null;
        readonly answer: string;
      }
    | {
        readonly kind: 'notice';
        readonly text: string;
        readonly failed: boolean;
      }
  );

export type Whole = Readonly<Record<string, Message>>;

type Found = { readonly result: Result; readonly from: Message };

type Index = {
  readonly results: ReadonlyMap<string, Found>;
  readonly agents: ReadonlyMap<string, ReadonlyArray<Message>>;
  readonly whole: Whole;
};

const indexOf = (messages: ReadonlyArray<Message>, whole: Whole): Index => {
  const results = new Map<string, Found>();
  const agents = new Map<string, Array<Message>>();
  for (const message of messages) {
    if (message.agent !== null) {
      const list = agents.get(message.agent);
      if (list === undefined) agents.set(message.agent, [message]);
      else list.push(message);
    }
    for (const part of message.parts)
      if (part.type === 'result')
        results.set(part.call, { result: part, from: message });
  }
  return { results, agents, whole };
};

const wholeResult = (index: Index, found: Found): Result => {
  const whole = index.whole[found.from.id];
  const part = whole?.parts.find(
    (each) => each.type === 'result' && each.call === found.result.call,
  );
  return part?.type === 'result' ? part : found.result;
};

const wholeTool = (index: Index, tool: Tool, at: string): Tool => {
  const part = index.whole[at]?.parts.find(
    (each) => each.type === 'tool' && each.id === tool.id,
  );
  return part?.type === 'tool' ? part : tool;
};

const agentOf = (tool: Tool, result: Result | null) =>
  tool.kind === 'agent' ? (tool.agent ?? result?.agent ?? null) : null;

type Run = {
  steps: Array<Step>;
  sources: Array<object>;
};

const callOf = (
  index: Index,
  tool: Tool,
  message: Message,
  sources: Array<object>,
): Call => {
  const found = index.results.get(tool.id) ?? null;
  const whole = index.whole[message.id];
  if (whole !== undefined) sources.push(whole);
  if (found !== null) {
    sources.push(found.from);
    const wholeFrom = index.whole[found.from.id];
    if (wholeFrom !== undefined) sources.push(wholeFrom);
  }
  const result = found === null ? null : wholeResult(index, found);
  const agent = agentOf(tool, result);
  const nested = agent === null ? null : (index.agents.get(agent) ?? []);
  if (nested !== null) sources.push(...nested);
  return {
    tool: wholeTool(index, tool, message.id),
    at: message.id,
    result,
    from: found?.from.id ?? null,
    agent: nested === null ? null : build(index, nested),
  };
};

const build = (
  index: Index,
  messages: ReadonlyArray<Message>,
): ReadonlyArray<Item> => {
  const items: Array<Item> = [];
  const open: { run: Run | null } = { run: null };
  let answer = '';

  const step = (message: Message, made: Step, sources: Array<object> = []) => {
    const run = (open.run ??= { steps: [], sources: [] });
    run.steps.push(made);
    run.sources.push(message, ...sources);
  };

  const add = (item: Item) => {
    const { run } = open;
    if (run !== null)
      items.push({
        kind: 'work',
        key: `work:${item.key}`,
        steps: run.steps,
        sources: run.sources,
      });
    open.run = null;
    items.push(item);
  };

  for (const message of messages) {
    const sources = [message];
    message.parts.forEach((part, at) => {
      const key = `${message.id}:${at}`;
      switch (part.type) {
        case 'prompt':
          answer = '';
          add({
            kind: 'prompt',
            key: message.id,
            sources,
            text: part.text,
            images: part.images,
            steered: part.steered,
          });
          return;
        case 'text':
          answer = part.text;
          add({
            kind: 'text',
            key,
            sources,
            text: part.text,
            streaming: false,
          });
          return;
        case 'chunk':
          if (part.channel === 'text')
            add({
              kind: 'text',
              key,
              sources,
              text: part.text,
              streaming: true,
            });
          else
            step(message, {
              kind: 'thought',
              key,
              text: part.text,
              streaming: true,
            });
          return;
        case 'reasoning':
          step(message, {
            kind: 'thought',
            key,
            text: part.text,
            streaming: false,
          });
          return;
        case 'tool': {
          const extra: Array<object> = [];
          const call = callOf(index, part, message, extra);
          step(message, { kind: 'call', key: part.id, call }, extra);
          return;
        }
        case 'question':
          step(message, { kind: 'asked', key: part.request, question: part });
          return;
        case 'plan':
          add({ kind: 'plan', key, sources, todos: part.todos });
          return;
        case 'aside':
          add({
            kind: 'aside',
            key: message.id,
            sources,
            question: part.question,
            answer: part.answer,
            error: part.error ?? null,
          });
          return;
        case 'end':
          add({
            kind: 'end',
            key: `${message.id}:end`,
            sources,
            id: message.id,
            status: part.status,
            error: part.error ?? null,
            answer,
          });
          return;
        case 'error':
          add({
            kind: 'notice',
            key,
            sources,
            text: part.message,
            failed: true,
          });
          return;
        case 'notice':
          add({ kind: 'notice', key, sources, text: part.text, failed: false });
          return;
      }
    });
  }
  const last = open.run;
  if (last !== null)
    items.push({
      kind: 'work',
      key: 'work:tail',
      steps: last.steps,
      sources: last.sources,
    });
  return items;
};

const sameSources = (one: Item, other: Item) =>
  one.kind === other.kind &&
  one.sources.length === other.sources.length &&
  one.sources.every((source, at) => source === other.sources[at]);

export const itemsOf = (
  messages: ReadonlyArray<Message>,
  whole: Whole,
  before: ReadonlyArray<Item> = [],
): ReadonlyArray<Item> => {
  const index = indexOf(messages, whole);
  const made = build(
    index,
    messages.filter((message) => message.agent === null),
  );
  if (before.length === 0) return made;
  const known = new Map(before.map((item) => [item.key, item]));
  return made.map((item) => {
    const old = known.get(item.key);
    return old !== undefined && sameSources(old, item) ? old : item;
  });
};
