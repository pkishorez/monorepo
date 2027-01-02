import { Struct } from 'effect';
import type {
  Job,
  JobStatus,
  Outcome,
  Part,
  Tool,
  Usage,
} from '../shared/index.ts';
import type { Chat, ChatAgent, ChatItem, WorkStatus } from './chat.ts';

type ItemOf<T extends ChatItem['type']> = Extract<
  ChatItem,
  { readonly type: T }
>;

type About = {
  readonly [
    K in 'parent' | 'call' | 'title' | 'prompt' | 'agentType' | 'model'
  ]?: ChatAgent[K] | undefined;
};

export type Place = Pick<ChatItem, 'id' | 'run' | 'at'>;

interface List {
  readonly items: Array<ChatItem>;
  drawn: ReadonlyArray<ChatItem> | null;
}

interface Thread extends List {
  about: ChatAgent;
}

interface Slot<Item extends ChatItem = ChatItem> {
  readonly list: List;
  readonly at: number;
  item: Item;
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

export const makeFold = () => {
  const main: List = { items: [], drawn: null };
  const agents = new Map<string, Thread>();
  const agentSlots = new Map<string, Slot>();
  const calledBy = new Map<string, Array<string>>();
  const jobs = new Map<string, Job & { readonly status: WorkStatus }>();
  const tools = new Map<string, Slot<ItemOf<'tool'>>>();
  const working = new Set<Slot<ItemOf<'tool'>>>();
  const names = new Map<string, Named>();
  const texts = new Map<string, Slot<ItemOf<'text'>>>();
  const questions = new Map<string, Slot<ItemOf<'question'>>>();
  const plans = new Map<string, Slot<ItemOf<'plan'>>>();
  const ends = new Map<string, Array<Slot<ItemOf<'end'>>>>();
  const usages = new Map<string, Usage>();
  const running = new Set<string>();
  const shownAgents = new Map<string, ChatAgent>();
  let agentsNow: Chat['agents'] | null = null;
  let context: Chat['context'];
  let lastAt = 0;

  const redraw = (list: List) => {
    list.drawn = null;
    if (list === main) return;
    shownAgents.delete((list as Thread).about.id);
    agentsNow = null;
  };

  const threadOf = (id: string): Thread => {
    const found = agents.get(id);
    if (found !== undefined) return found;
    const made: Thread = {
      items: [],
      drawn: null,
      about: { id, parent: null, status: 'running', items: [] },
    };
    agents.set(id, made);
    agentsNow = null;
    return made;
  };

  const listOf = (agent: string | null): List =>
    agent === null ? main : threadOf(agent);

  const push = <Item extends ChatItem>(list: List, item: Item): Slot<Item> => {
    const slot = { list, at: list.items.length, item };
    list.items.push(item);
    redraw(list);
    return slot;
  };

  const change = <Item extends ChatItem>(
    slot: Slot<Item>,
    fields: Partial<Item>,
  ) => {
    slot.item = { ...slot.item, ...fields };
    slot.list.items[slot.at] = slot.item;
    redraw(slot.list);
  };

  const redrawAgentItem = (id: string) => {
    const slot = agentSlots.get(id);
    if (slot !== undefined) redraw(slot.list);
  };

  const describe = (
    thread: Thread,
    about: About | Partial<Pick<ChatAgent, 'status' | 'ended' | 'error'>>,
  ) => {
    const { id, call } = thread.about;
    const known = Object.entries(about).filter(
      ([, value]) => value !== undefined,
    );
    thread.about = { ...thread.about, ...Object.fromEntries(known) };
    redraw(thread);
    const { call: now } = thread.about;
    if (now === undefined || now === call) return;
    calledBy.set(now, [...(calledBy.get(now) ?? []), id]);
    redrawAgentItem(id);
  };

  const setWork = (
    slot: Slot<ItemOf<'tool'>>,
    fields: Partial<ItemOf<'tool'>> & Pick<ItemOf<'tool'>, 'status'>,
  ) => {
    change(slot, fields);
    if (fields.status === 'running') working.add(slot);
    else working.delete(slot);
  };

  const startAgent = (thread: Thread, at: number) => {
    const { status, began = at } = thread.about;
    thread.about = {
      ...Struct.omit(thread.about, ['ended', 'error']),
      status: 'running',
      began: status === 'running' ? began : at,
    };
    redraw(thread);
  };

  const keepsWorking = (slot: Slot<ItemOf<'tool'>>, job: string) => {
    slot.item = Struct.omit(slot.item, ['ended']);
    setWork(slot, { job, status: 'running' });
  };

  const stopTools = (list: List, at: number, run?: string | null) => {
    for (const slot of working) {
      const { item } = slot;
      if (
        slot.list === list &&
        item.status === 'running' &&
        (run === undefined || (item.run === run && item.job === undefined))
      )
        settle(slot, 'stopped', at);
    }
  };

  const endAgent = (
    thread: Thread,
    status: JobStatus,
    at: number,
    error?: string,
  ) => {
    describe(thread, {
      status,
      ended: at,
      ...(error === undefined ? {} : { error }),
    });
    stopTools(thread, at);
  };

  const agentIn = ({ item: { agent } }: Slot<ItemOf<'tool'>>) =>
    agent === undefined ? undefined : agents.get(agent);

  const settle = (
    slot: Slot<ItemOf<'tool'>>,
    status: JobStatus,
    at: number,
  ) => {
    setWork(slot, { status, ended: at });
    const thread = agentIn(slot);
    const { result } = slot.item;
    if (thread?.about.status === 'running')
      endAgent(thread, status, at, result?.error ? result.output : undefined);
  };

  const attach = (thread: Thread) => {
    const { id, call } = thread.about;
    const slot = call === undefined ? undefined : tools.get(call);
    if (slot === undefined) return;
    change(slot, { agent: id });
    const { tool } = slot.item;
    if (tool.kind === 'agent') {
      const { prompt, title, agentType, model } = tool;
      describe(thread, { prompt, title, agentType, model });
    }
    const job = jobs.get(id);
    if (job?.status === 'running') keepsWorking(slot, job.id);
  };

  const callOf = (job: Job): string | undefined =>
    job.call ?? agents.get(job.id)?.about.call;

  const startJob = (job: Job, at: number) => {
    jobs.set(job.id, { ...job, status: 'running' });
    const call = callOf(job);
    const slot = call === undefined ? undefined : tools.get(call);
    if (slot === undefined) return;
    keepsWorking(slot, job.id);
    const thread = agentIn(slot);
    if (thread !== undefined) startAgent(thread, at);
  };

  const endJob = (id: string, status: JobStatus, at: number) => {
    const job = jobs.get(id);
    if (job === undefined) return;
    jobs.set(id, { ...job, status });
    const call = callOf(job);
    const slot = call === undefined ? undefined : tools.get(call);
    if (slot !== undefined) settle(slot, status, at);
    const thread = agents.get(id);
    if (thread?.about.status === 'running') endAgent(thread, status, at);
  };

  const pushEnd = (item: ItemOf<'end'>) => {
    const { run } = item;
    if (run === null) return push(main, item);
    const usage = usages.get(run);
    const slot = push(main, usage === undefined ? item : { ...item, usage });
    ends.set(run, [...(ends.get(run) ?? []), slot]);
  };

  const interrupt = ({ id }: Place) => {
    for (const job of jobs.values())
      if (job.status === 'running')
        jobs.set(job.id, { ...job, status: 'stopped' });
    stopTools(main, lastAt);
    for (const thread of agents.values())
      if (thread.about.status === 'running')
        endAgent(thread, 'stopped', lastAt);
    for (const slot of questions.values())
      if (slot.item.status === 'open') change(slot, { status: 'expired' });
    for (const run of running)
      pushEnd({
        id: `${id}:${run}`,
        run,
        at: lastAt,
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
    if (found === undefined)
      plans.set(key, push(listOf(agent), { ...place, type: 'plan', todos }));
    else change(found, { todos });
  };

  const addTool = (place: Place, agent: string | null, tool: Tool) => {
    if (tool.kind === 'todo') return plan(place, agent, tool.todos);
    const name = names.get(tool.id);
    const slot = push<ItemOf<'tool'>>(listOf(agent), {
      ...place,
      type: 'tool',
      tool: name === undefined ? tool : named(tool, name),
      status: 'running',
    });
    tools.set(tool.id, slot);
    working.add(slot);
    calledBy.get(tool.id)?.forEach(redrawAgentItem);
    if (tool.kind !== 'agent' || tool.agent === undefined) return;
    const thread = threadOf(tool.agent);
    describe(thread, { parent: agent, call: tool.id });
    attach(thread);
  };

  const add = (place: Place, agent: string | null, part: Part): void => {
    if (part.type === 'interrupted') return interrupt(place);
    lastAt = Math.max(lastAt, place.at);
    switch (part.type) {
      case 'start':
        if (agent !== null) startAgent(threadOf(agent), place.at);
        else if (place.run !== null) running.add(place.run);
        return;
      case 'queued':
      case 'began':
        return;
      case 'text': {
        const found = texts.get(part.block);
        if (found !== undefined) {
          const before = found.item.text.slice(0, part.offset);
          change(found, { text: before + part.text });
          return;
        }
        const { channel, text } = part;
        texts.set(
          part.block,
          push(listOf(agent), { ...place, type: 'text', channel, text }),
        );
        return;
      }
      case 'tool':
        addTool(place, agent, part);
        return;
      case 'named':
        names.set(part.call, part);
        return;
      case 'result': {
        const slot = tools.get(part.call);
        if (slot === undefined) return;
        change(slot, { result: part });
        if (part.agent !== undefined) {
          const thread = threadOf(part.agent);
          describe(thread, { parent: agent, call: part.call });
          attach(thread);
          return;
        }
        const { job } = slot.item;
        if (job !== undefined && jobs.get(job)?.status === 'running') return;
        settle(slot, part.error ? 'failed' : 'completed', place.at);
        return;
      }
      case 'agent': {
        const { type: _, id, ...about } = part;
        if (!agentSlots.has(id))
          agentSlots.set(
            id,
            push(listOf(agent), { ...place, type: 'agent', agent: id }),
          );
        const thread = threadOf(id);
        describe(thread, { ...about, parent: agent });
        attach(thread);
        return;
      }
      case 'question':
        questions.set(
          part.request,
          push(listOf(agent), {
            ...place,
            type: 'question',
            question: part,
            status: 'open',
          }),
        );
        return;
      case 'answered':
      case 'expired': {
        const slot = questions.get(part.request);
        if (slot === undefined) return;
        change(slot, {
          status: part.type,
          ...(part.type === 'answered' ? { reply: part.reply } : {}),
        });
        return;
      }
      case 'job':
        startJob(part.job, place.at);
        return;
      case 'jobEnd':
        endJob(part.job, part.status, place.at);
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
      case 'usage': {
        if (place.run === null) return;
        const usage = added(usages.get(place.run), part.usage);
        usages.set(place.run, usage);
        for (const slot of ends.get(place.run) ?? []) change(slot, { usage });
        return;
      }
      case 'end': {
        if (agent !== null) {
          endAgent(threadOf(agent), DONE[part.status], place.at, part.error);
          return;
        }
        const { at: fork, error, status } = part;
        if (place.run !== null) running.delete(place.run);
        stopTools(main, place.at, place.run);
        pushEnd({
          ...place,
          type: 'end',
          status,
          ...(fork === undefined ? {} : { fork }),
          ...(error === undefined ? {} : { error }),
        });
        return;
      }
      case 'prompt':
      case 'error':
      case 'notice':
      case 'unknown':
        push(listOf(agent), { ...place, ...part });
        return;
    }
  };

  const isHidden = (item: ChatItem): boolean =>
    item.type === 'text'
      ? item.text.trim() === ''
      : item.type === 'agent' &&
        tools.has(agents.get(item.agent)?.about.call ?? '');

  const drawnIn = (list: List): ReadonlyArray<ChatItem> => {
    list.drawn ??= list.items.filter((item) => !isHidden(item));
    return list.drawn;
  };

  const shownAgent = (id: string, thread: Thread): ChatAgent => {
    const known = shownAgents.get(id);
    if (known !== undefined) return known;
    const shown = { ...thread.about, items: drawnIn(thread) };
    shownAgents.set(id, shown);
    return shown;
  };

  const shownNow = (): Chat['agents'] => {
    agentsNow ??= Object.fromEntries(
      [...agents].map(([id, thread]) => [id, shownAgent(id, thread)]),
    );
    return agentsNow;
  };

  return {
    add,
    read: (queued: Chat['queued']): Chat => ({
      running: running.size > 0,
      items: drawnIn(main),
      queued,
      agents: shownNow(),
      jobs: [...jobs.values()],
      ...(context === undefined ? {} : { context }),
    }),
  };
};
