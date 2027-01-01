import { Struct } from 'effect';
import type {
  Job,
  JobStatus,
  Message,
  Outcome,
  Part,
  Tool,
  Usage,
} from '../shared/index.ts';
import type { Chat, ChatAgent, ChatItem, WorkStatus } from './chat.ts';
import { orderRuns } from './order.ts';

type Writable<T> = { -readonly [K in keyof T]: T[K] };

type ItemOf<T extends ChatItem['type']> = Writable<
  Extract<ChatItem, { readonly type: T }>
>;

type About = {
  readonly [
    K in 'parent' | 'call' | 'title' | 'prompt' | 'agentType' | 'model'
  ]?: Thread[K] | undefined;
};

type Place = Pick<ChatItem, 'id' | 'run' | 'at'>;

interface Thread extends Writable<Omit<ChatAgent, 'items'>> {
  readonly items: Array<ChatItem>;
}

const DONE: Readonly<Record<Outcome, JobStatus>> = {
  completed: 'completed',
  cancelled: 'stopped',
  failed: 'failed',
};

type Named = Extract<Part, { readonly type: 'named' }>;

type Input = Extract<Tool, { kind: 'mcp' }>['input'];

const inputOf = (tool: Tool): Input =>
  tool.kind === 'other' || tool.kind === 'mcp'
    ? tool.input
    : (Struct.omit(tool, [
        'type',
        'id',
        'name',
        'title',
        'kind',
      ]) as unknown as Input);

const named = (given: Tool, { name, server, tool }: Named): Tool => {
  if (server !== undefined && tool !== undefined)
    return {
      type: 'tool',
      id: given.id,
      name,
      kind: 'mcp',
      title: `${server}: ${tool}`,
      server,
      tool,
      input: inputOf(given),
    };
  return given.kind === 'other' && given.title === 'Tool'
    ? { ...given, name, title: name }
    : { ...given, name };
};

const added = (before: Usage | undefined, usage: Usage): Usage =>
  before === undefined
    ? usage
    : {
        input: before.input + usage.input,
        output: before.output + usage.output,
        cacheRead: (before.cacheRead ?? 0) + (usage.cacheRead ?? 0),
        cacheWrite: (before.cacheWrite ?? 0) + (usage.cacheWrite ?? 0),
      };

const makeChat = () => {
  const items: Array<ChatItem> = [];
  const queued: Array<Chat['queued'][number]> = [];
  const agents = new Map<string, Thread>();
  const jobs = new Map<string, Job & { status: WorkStatus }>();
  const tools = new Map<string, ItemOf<'tool'>>();
  const names = new Map<string, Named>();
  const texts = new Map<string, ItemOf<'text'>>();
  const questions = new Map<string, ItemOf<'question'>>();
  const plans = new Map<string, ItemOf<'plan'>>();
  const usages = new Map<string, Usage>();
  const running = new Set<string>();
  const shown = new Set<string>();
  let context: Chat['context'];

  const threadOf = (id: string): Thread => {
    const found = agents.get(id);
    if (found !== undefined) return found;
    const made: Thread = { id, parent: null, status: 'running', items: [] };
    agents.set(id, made);
    return made;
  };

  const listOf = (agent: string | null) =>
    agent === null ? items : threadOf(agent).items;

  const describe = (thread: Thread, about: About) => {
    for (const [key, value] of Object.entries(about))
      if (value !== undefined) Object.assign(thread, { [key]: value });
  };

  const stopTools = (list: ReadonlyArray<ChatItem>, run?: string | null) => {
    for (const item of list)
      if (
        item.type === 'tool' &&
        item.status === 'running' &&
        (run === undefined || (item.run === run && item.job === undefined))
      )
        settle(item, 'stopped');
  };

  const endAgent = (thread: Thread, status: JobStatus) => {
    thread.status = status;
    stopTools(thread.items);
  };

  const settle = (item: ItemOf<'tool'>, status: JobStatus) => {
    item.status = status;
    const thread =
      item.agent === undefined ? undefined : agents.get(item.agent);
    if (thread?.status === 'running') endAgent(thread, status);
  };

  const attach = (thread: Thread) => {
    const call = thread.call;
    const item = call === undefined ? undefined : tools.get(call);
    if (item === undefined) return;
    item.agent = thread.id;
    if (item.tool.kind === 'agent') {
      const { prompt, title, agentType, model } = item.tool;
      describe(thread, { prompt, title, agentType, model });
    }
    const job = jobs.get(thread.id);
    if (job?.status === 'running') {
      item.job = job.id;
      item.status = 'running';
    }
  };

  const callOf = (job: Job): string | undefined =>
    job.call ?? agents.get(job.id)?.call;

  const startJob = (job: Job) => {
    jobs.set(job.id, { ...job, status: 'running' });
    const call = callOf(job);
    const item = call === undefined ? undefined : tools.get(call);
    if (item === undefined) return;
    item.job = job.id;
    item.status = 'running';
    const thread =
      item.agent === undefined ? undefined : agents.get(item.agent);
    if (thread !== undefined) thread.status = 'running';
  };

  const endJob = (id: string, status: JobStatus) => {
    const job = jobs.get(id);
    if (job === undefined) return;
    job.status = status;
    const call = callOf(job);
    const item = call === undefined ? undefined : tools.get(call);
    if (item !== undefined) settle(item, status);
    const thread = agents.get(id);
    if (thread?.status === 'running') endAgent(thread, status);
  };

  const interrupt = (place: Place) => {
    for (const job of jobs.values())
      if (job.status === 'running') job.status = 'stopped';
    stopTools(items);
    for (const thread of agents.values())
      if (thread.status === 'running') endAgent(thread, 'stopped');
    for (const question of questions.values())
      if (question.status === 'open') question.status = 'expired';
    for (const run of running)
      items.push({
        ...place,
        id: `${place.id}:${run}`,
        run,
        type: 'end',
        status: 'interrupted',
      });
    running.clear();
  };

  const plan = (
    place: Place,
    agent: string | null,
    todos: ItemOf<'plan'>['todos'],
  ) => {
    const key = `${agent ?? ''}:${place.run ?? ''}`;
    const found = plans.get(key);
    if (found !== undefined) {
      found.todos = todos;
      return;
    }
    const made: ItemOf<'plan'> = { ...place, type: 'plan', todos };
    plans.set(key, made);
    listOf(agent).push(made);
  };

  const addTool = (place: Place, agent: string | null, tool: Tool) => {
    if (tool.kind === 'todo') return plan(place, agent, tool.todos);
    const name = names.get(tool.id);
    const item: ItemOf<'tool'> = {
      ...place,
      type: 'tool',
      tool: name === undefined ? tool : named(tool, name),
      status: 'running',
    };
    tools.set(tool.id, item);
    listOf(agent).push(item);
    if (tool.kind !== 'agent' || tool.agent === undefined) return;
    const thread = threadOf(tool.agent);
    describe(thread, { parent: agent, call: tool.id });
    attach(thread);
  };

  const add = (place: Place, agent: string | null, part: Part) => {
    switch (part.type) {
      case 'start':
        if (agent !== null) threadOf(agent).status = 'running';
        else if (place.run !== null) running.add(place.run);
        return;
      case 'queued':
      case 'began':
        return;
      case 'prompt':
        listOf(agent).push({ ...place, ...part });
        return;
      case 'text': {
        const found = texts.get(part.block);
        if (found !== undefined) {
          found.text = found.text.slice(0, part.offset) + part.text;
          return;
        }
        const { channel, text } = part;
        const made: ItemOf<'text'> = { ...place, type: 'text', channel, text };
        texts.set(part.block, made);
        listOf(agent).push(made);
        return;
      }
      case 'tool':
        addTool(place, agent, part);
        return;
      case 'named':
        names.set(part.call, part);
        return;
      case 'result': {
        const item = tools.get(part.call);
        if (item === undefined) return;
        item.result = part;
        if (part.agent !== undefined) {
          const thread = threadOf(part.agent);
          describe(thread, { parent: agent, call: part.call });
          attach(thread);
          return;
        }
        const job = item.job === undefined ? undefined : jobs.get(item.job);
        if (job?.status === 'running') return;
        settle(item, part.error ? 'failed' : 'completed');
        return;
      }
      case 'agent': {
        const { type: _, id, ...about } = part;
        if (!shown.has(id)) {
          shown.add(id);
          listOf(agent).push({ ...place, type: 'agent', agent: id });
        }
        const thread = threadOf(id);
        describe(thread, { ...about, parent: agent });
        attach(thread);
        return;
      }
      case 'question': {
        const made: ItemOf<'question'> = {
          ...place,
          type: 'question',
          question: part,
          status: 'open',
        };
        questions.set(part.request, made);
        listOf(agent).push(made);
        return;
      }
      case 'answered':
      case 'expired': {
        const item = questions.get(part.request);
        if (item === undefined) return;
        item.status = part.type;
        if (part.type === 'answered') item.reply = part.reply;
        return;
      }
      case 'job':
        startJob(part.job);
        return;
      case 'jobEnd':
        endJob(part.job, part.status);
        return;
      case 'plan':
        plan(place, agent, part.todos);
        return;
      case 'context':
        if (agent !== null) return;
        context = {
          used: part.used,
          ...(part.size === undefined ? {} : { size: part.size }),
        };
        return;
      case 'usage':
        if (place.run !== null)
          usages.set(place.run, added(usages.get(place.run), part.usage));
        return;
      case 'end': {
        if (agent !== null) {
          endAgent(threadOf(agent), DONE[part.status]);
          return;
        }
        const { at: fork, error, status } = part;
        if (place.run !== null) running.delete(place.run);
        stopTools(items, place.run);
        items.push({
          ...place,
          type: 'end',
          status,
          ...(fork === undefined ? {} : { fork }),
          ...(error === undefined ? {} : { error }),
        });
        return;
      }
      case 'interrupted':
        interrupt(place);
        return;
      case 'error':
      case 'notice':
      case 'unknown':
        listOf(agent).push({ ...place, ...part });
        return;
    }
  };

  const withUsage = (item: ChatItem): ChatItem => {
    const usage = item.run === null ? undefined : usages.get(item.run);
    return item.type === 'end' && usage !== undefined
      ? { ...item, usage }
      : item;
  };

  const hidden = (item: ChatItem): boolean =>
    item.type === 'text'
      ? item.text.trim() === ''
      : item.type === 'agent' && tools.has(agents.get(item.agent)?.call ?? '');

  const drawn = (list: ReadonlyArray<ChatItem>): ReadonlyArray<ChatItem> =>
    list.filter((item) => !hidden(item)).map(withUsage);

  return {
    add,
    queue: (place: Place, part: Part) => {
      if (part.type === 'prompt')
        queued.push({ ...place, text: part.text, images: part.images });
    },
    read: (): Chat => ({
      running: running.size > 0,
      items: drawn(items),
      queued,
      agents: Object.fromEntries(
        [...agents].map(([id, thread]) => [
          id,
          { ...thread, items: drawn(thread.items) },
        ]),
      ),
      jobs: [...jobs.values()],
      ...(context === undefined ? {} : { context }),
    }),
  };
};

export const view = (messages: ReadonlyArray<Message>): Chat => {
  const chat = makeChat();
  const ordered = orderRuns(messages);
  for (const { id, run, at, agent, parts } of ordered.messages) {
    const waiting = run !== null && ordered.waiting.has(run);
    parts.forEach((part, index) => {
      const place = { id: index === 0 ? id : `${id}:${index}`, run, at };
      if (waiting) chat.queue(place, part);
      else chat.add(place, agent, part);
    });
  }
  return chat.read();
};
