import { describe, expect, it } from 'vitest';
import type { Chat as Talk, ChatItem } from '@kestack/ai-toolkit/projection';
import { Story } from '@kestack/kabuki/fake';
import type {
  AgentSeen,
  ChatSeen,
} from '../../../../../../../../replica/index.ts';
import type { Connection } from '../../../../../../../shared/index.ts';
import type { Unsent } from '../../../shared/index.ts';
import { Chat } from '../index.ts';
import {
  duesIn,
  fileSeen,
  linesOf,
  linesOfAgent,
  ranLine,
  shownFrom,
} from '../shared/index.ts';

const CLAUDE: AgentSeen = {
  agentId: 'claude',
  provider: 'claude',
  name: 'Claude',
  takesKey: false,
  isChecking: false,
  usage: null,
  signIn: null,
  status: {
    _tag: 'Ready',
    account: null,
    plan: null,
    models: [
      {
        id: 'opus',
        name: 'Opus',
        efforts: ['low', 'max'],
        speeds: [{ id: 'fast', name: 'Fast' }],
        isRecommended: false,
      },
      {
        id: 'sonnet',
        name: 'Sonnet',
        efforts: ['low'],
        speeds: [],
        isRecommended: true,
      },
    ],
  },
};

const chat = (status: ChatSeen['status'] = 'Resting'): ChatSeen => ({
  chatId: 'a-chat',
  title: 'My list',
  agentId: 'claude',
  saidAt: 1,
  status,
  problem: null,
  prompts: [],
  settings: { model: null, effort: null, speed: null },
  without: [],
  asks: [],
});

const props = (
  seen: ChatSeen | null = chat(),
  link: Connection['link'] = 'Online',
) => ({
  account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
  connections: {
    connectServer: 'connect-1',
    computers: { 'ada-mini': { link, seen: { apps: [], leftBehind: [] } } },
  },
  computer: {
    computerId: 'ada-mini',
    name: 'Ada-Mini',
    status: {
      _tag: 'Online' as const,
      address: 'https://ada-mini.test',
      key: 'one',
    },
    serverSha256: 'connect-1',
    problem: null,
    lastHeardAt: '2026-01-01T00:00:00.000Z',
    apps: [],
  },
  computers: [],
  apps: [
    {
      id: 'todos',
      name: 'Todos',
      icon: 'check',
      description: '',
      released: null,
    },
  ],
  chatId: 'a-chat',
  agents: [],
  chat: seen,
  agent: CLAUDE as AgentSeen | null,
  sending: null as string | null,
  isComing: false,
  hasStarted: true,
  unsent: [] as ReadonlyArray<Unsent>,
  refused: null,
  removed: null,
  schedules: [],
  memories: [],
});

const DELETE = {
  _tag: 'Delete',
  askId: 'delete',
  app: 'todos',
  computer: null,
  question: 'Delete Milk?',
} as const;

const start = (...given: Parameters<typeof props>) =>
  Story.start(Chat, { props: props(...given) });

const commands = (s: ReturnType<typeof start>) =>
  s.running.map(({ name }) => name);

const RED = { color: { choices: ['red'] } };

const FAILED: Unsent = {
  changeId: 'a-change',
  promptId: 'first',
  text: 'My list',
  files: [],
  at: 1,
  saving: 'failed',
  why: 'No room',
};

describe('Chat', () => {
  it('lets go of a message that was refused, and of the chat when it never started', () => {
    for (const hasStarted of [true, false]) {
      const s = Story.start(Chat, {
        props: { ...props(), hasStarted, unsent: [FAILED] },
      });
      s.send({ _tag: 'WhyOpened', changeId: 'a-change' });
      s.send({ _tag: 'DiscardAsked' });
      expect(s.model.whyOpen).toBeNull();
      if (hasStarted) expect(() => s.emitted({ _tag: 'Gone' })).toThrow();
      else s.emitted({ _tag: 'Gone' });
    }
  });

  it('brings each message just sent into view, and not the first', () => {
    const s = Story.start(Chat, {
      props: {
        ...props({
          ...chat(),
          prompts: [
            { promptId: 'first', text: 'My list', files: [], at: 1, due: null },
          ],
        }),
        sending: 'second',
      },
    });
    s.resolve('sent', { _tag: 'Sent', promptId: 'second' });
    const { pinned } = s.model;
    expect(pinned).not.toBeNull();
    s.send({ _tag: 'Sent', promptId: 'third' });
    expect(s.model.pinned).not.toBe(pinned);
    const first = start();
    first.send({ _tag: 'Sent', promptId: 'first' });
    expect(first.model.pinned).toBeNull();
  });

  it('stops only what runs, once, and can stop again when that failed', () => {
    const resting = start();
    resting.send({ _tag: 'StopAsked' });
    expect(resting.state).toEqual({ _tag: 'Still' });

    const s = start(chat('Working'));
    s.send({ _tag: 'StopAsked' }).send({ _tag: 'StopAsked' });
    expect(commands(s).filter((name) => name === 'stopChat')).toHaveLength(1);
    s.resolve('stopChat', { _tag: 'NotStopped', why: 'No answer' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.refused).toBe('No answer');
    s.send({ _tag: 'StopAsked' });
    expect(s.state).toEqual({ _tag: 'Stopping' });
    s.resolve('stopChat', { _tag: 'Stopped' });
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('answers a question once, and again only when that failed', () => {
    const s = start(chat('Waiting'));
    const answer = { _tag: 'AnswerAsked', request: 'q', reply: RED } as const;
    s.send(answer).send(answer);
    expect(commands(s).filter((name) => name === 'answerChat')).toHaveLength(1);
    s.resolve('answerChat', {
      _tag: 'NotAnswered',
      request: 'q',
      why: 'No answer',
    });
    expect(s.model).toMatchObject({ answered: [], refused: 'No answer' });
    s.send(answer).expectRunning('answerChat');
  });

  it('decides only what is asked now, and says when that failed', () => {
    const ask = DELETE;
    const yes = {
      _tag: 'DecideAsked',
      askId: 'delete',
      isYes: true,
      when: null,
    } as const;
    const before = start(chat('Working'));
    before.send(yes);
    expect(commands(before)).not.toContain('DecideAsk.run');
    const s = start({ ...chat('Waiting'), asks: [ask] });
    s.send(yes).expectRunning('DecideAsk.run');
    s.send({ _tag: 'NotChanged', why: 'No room' });
    expect(s.model.refused).toBe('No room');
  });

  it.each([
    [
      { _tag: 'ScheduleChangeAsked', scheduleId: 'c', change: { isOn: false } },
      { _tag: 'ScheduleChanged', scheduleId: 'c', change: { isOn: false } },
    ],
    [
      { _tag: 'ScheduleRemoveAsked', scheduleId: 'c' },
      { _tag: 'ScheduleRemoved', scheduleId: 'c' },
    ],
    [
      { _tag: 'ForgetAsked', memoryId: 'm' },
      { _tag: 'Forgotten', memoryId: 'm' },
    ],
    [{ _tag: 'UndoAsked' }, { _tag: 'Undone' }],
  ] as const)('leaves %j to the Assistant', (asked, emitted) => {
    const s = start();
    s.send({ _tag: 'NotChanged', why: 'No room' });
    s.send(asked).emitted(emitted);
    expect(s.model.refused).toBeNull();
  });

  it('asks for what is missing together, and again once with each start of Connect, when a link fails or ends', () => {
    const s = start();
    const link = {
      address: 'https://ada-mini.test/a',
      until: 100,
      name: 'garden.png',
      mediaType: 'image/png',
      bytes: 10,
    };
    const asks = () => s.running.filter(({ name }) => name === 'links').length;
    const linked = (askedWith: string) =>
      s.send({
        _tag: 'Linked',
        askedWith,
        of: ['a.png', 'b.pdf'],
        links: [link, null],
      });
    const failed = () =>
      s.send({ _tag: 'LinkFailed', of: 'a.png', address: link.address });
    const seen = (of: string) => fileSeen(s.model, of);
    s.send({ _tag: 'LinkWanted', of: 'a.png' });
    s.send({ _tag: 'LinkWanted', of: 'b.pdf' });
    expect(asks()).toBe(1);
    expect(seen('b.pdf')).toMatchObject({ address: null, isGone: false });
    linked('one');
    expect(asks()).toBe(0);
    expect(seen('a.png')).toMatchObject({
      kind: 'picture',
      address: link.address,
    });
    expect(seen('b.pdf')).toMatchObject({ kind: 'file', isGone: true });

    failed();
    expect(seen('a.png')).toMatchObject({ address: null, isGone: false });
    expect(asks()).toBe(1);
    linked('one');
    s.send({ _tag: 'LinkLoaded', of: 'a.png', address: link.address });
    failed();
    expect(seen('a.png').isBroken).toBe(false);
    linked('one');
    failed();
    expect(seen('a.png')).toMatchObject({ kind: 'picture', isBroken: true });
    expect(asks()).toBe(0);

    s.send({ _tag: 'LinksEnded', until: 100 });
    expect(asks()).toBe(1);
    expect(seen('a.png').address).toBe(link.address);
    linked('before');
    expect(asks()).toBe(1);
  });

  it('closes a card shown in full once another agent is open, or none', () => {
    const s = start();
    s.send({ _tag: 'CardEnlarged', card: 'a-call' });
    expect(s.model.enlarged).toBe('a-call');
    s.props({ ...props(), agents: ['one'] });
    s.resolve('enlarged', { _tag: 'CardClosed' });
    expect(s.model.enlarged).toBeNull();
  });

  it('is Stopping only while it stops something, in Stories of 3 steps, as what it is asked grows without end', () => {
    Story.explore(
      Chat,
      { props: props(chat('Working')) },
      {
        depth: 3,
        invariant: ({ state, running }) =>
          state._tag === 'Still' ||
          running.some(({ name }) => name === 'stopChat'),
      },
    );
  });
});

const at = (id: string) => ({ id, run: 'run', at: 10 });

const prompt = (id: string, text: string): ChatItem => ({
  ...at(id),
  type: 'prompt',
  text,
  images: [],
  steered: false,
});

const text = (id: string, said: string, isThought = false): ChatItem => ({
  ...at(id),
  type: 'text',
  channel: isThought ? 'reasoning' : 'text',
  text: said,
});

const read = (id: string, status: 'running' | 'completed' | 'failed') =>
  ({
    ...at(id),
    type: 'tool',
    status,
    tool: {
      type: 'tool',
      id,
      name: 'Read',
      title: `Read ${id}`,
      kind: 'read',
      path: id,
    },
  }) satisfies ChatItem;

const end = (
  status: 'completed' | 'cancelled' | 'failed' | 'interrupted',
  error?: string,
): ChatItem => ({
  ...at('end'),
  type: 'end',
  status,
  ...(error === undefined ? {} : { error }),
});

const lines = (
  items: ReadonlyArray<ChatItem>,
  seen: Partial<ChatSeen> = {},
  agents: Talk['agents'] = {},
  dues: ReadonlyMap<string, number> = new Map(),
  unsent: ReadonlyArray<Unsent> = [],
  promptIds: ReadonlyMap<string, string> = new Map(),
) =>
  linesOf({ items, agents }, { ...chat(), ...seen }, dues, unsent, promptIds);

const kinds = (...given: Parameters<typeof lines>) =>
  lines(...given).map(({ kind }) => kind);

describe('what a chat shows', () => {
  const later = (item: ChatItem, seconds: number): ChatItem => ({
    ...item,
    at: seconds * 1000,
  });

  it('counts what the agent did between two things it said, and how long it took', () => {
    const shot = (id: string) => ({
      ...read(id, 'completed'),
      result: {
        type: 'result' as const,
        call: id,
        output: '',
        truncated: false,
        error: false,
        images: [
          { type: 'image' as const, mediaType: 'image/png', path: `${id}/0` },
        ],
      },
    });
    const done = [
      later(prompt('p', 'Go'), 1),
      later(shot('a'), 2),
      later(text('t', 'Hm', true), 4),
      later(read('b.txt', 'failed'), 5),
      later(text('r', 'Done'), 9),
      later(shot('c'), 10),
    ];
    const first = {
      kind: 'Steps',
      count: 2,
      since: 2000,
      until: 9000,
      pictures: ['a/0'],
    };
    const counting = { kind: 'Steps', count: 1, since: 10_000, until: null };
    for (const status of ['Working', 'Waiting'] as const)
      expect(lines(done, { status })).toMatchObject([
        { kind: 'Said' },
        first,
        { kind: 'Reply' },
        counting,
      ]);
    expect(lines([...done, later(end('completed'), 12)])).toMatchObject([
      { kind: 'Said' },
      first,
      { kind: 'Reply' },
      { ...counting, until: 12_000, pictures: ['c/0'] },
    ]);
  });

  it('has a row for each agent that helps, between the steps around it, and its own lines', () => {
    const asked = (id: string, agent?: string): ChatItem => ({
      ...at(id),
      type: 'tool',
      status: 'running',
      tool: {
        type: 'tool',
        id,
        name: 'Agent',
        title: 'Look',
        kind: 'agent',
        prompt: '',
      },
      ...(agent === undefined ? {} : { agent }),
    });
    const agents: Talk['agents'] = {
      one: {
        id: 'one',
        parent: null,
        status: 'completed',
        ended: 40,
        title: 'Find it',
        prompt: 'Find the garden',
        call: '1',
        items: [read('x', 'completed'), asked('inside', 'two')],
      },
      two: {
        id: 'two',
        parent: 'one',
        status: 'running',
        call: 'inside',
        items: [],
      },
    };
    expect(
      lines(
        [read('a', 'completed'), asked('1', 'one'), asked('2')],
        { status: 'Working' },
        agents,
      ),
    ).toMatchObject([
      { kind: 'Steps', count: 1, until: 10 },
      {
        kind: 'Agent',
        agent: 'one',
        name: 'Find it',
        status: 'done',
        until: 40,
      },
      {
        kind: 'Agent',
        agent: null,
        name: 'Look',
        status: 'working',
        until: null,
      },
    ]);
    expect(linesOfAgent(agents['one']!, agents)).toMatchObject([
      { kind: 'Said', text: 'Find the garden' },
      { kind: 'Steps', count: 1 },
      { kind: 'Agent', agent: 'two', status: 'working' },
    ]);
    expect(linesOfAgent(agents['two']!, agents)).toMatchObject([
      { kind: 'Doing' },
    ]);
  });

  const skill = (id: string, fields: object = {}): ChatItem => ({
    ...at(id),
    type: 'tool',
    status: 'running',
    tool: {
      type: 'tool',
      id,
      name: 'Skill',
      title: 'Skill',
      kind: 'other',
      input: {},
    },
    agent: 'one',
    ...fields,
  });

  it('has a row for an agent that any other tool started', () => {
    const one = {
      id: 'one',
      parent: null,
      status: 'running',
      call: '1',
      items: [],
    } as const;
    expect(
      lines(
        [skill('1')],
        { status: 'Working' },
        { one: { ...one, title: 'Review it' } },
      ),
    ).toMatchObject([{ kind: 'Agent', agent: 'one', name: 'Review it' }]);
  });

  it('counts an agent asked again from its latest start, and leaves the first row as that call went', () => {
    const one = {
      id: 'one',
      parent: null,
      status: 'running',
      call: '2',
      began: 9000,
      items: [],
    } as const;
    expect(
      lines(
        [skill('1', { status: 'failed', ended: 40 }), skill('2', { at: 8000 })],
        { status: 'Working' },
        { one },
      ),
    ).toMatchObject([
      { kind: 'Agent', status: 'failed', since: 10, until: 40 },
      { kind: 'Agent', status: 'working', since: 9000, until: null },
    ]);
  });

  it('says at the end of an agent why it failed', () => {
    const one = {
      id: 'one',
      parent: null,
      status: 'failed',
      items: [read('a', 'failed')],
    } as const;
    const said = (agent: Talk['agents'][string]) =>
      linesOfAgent(agent, {}).at(-1);
    expect(said({ ...one, error: 'No credit' })).toMatchObject({
      kind: 'Note',
      text: 'No credit',
      isProblem: true,
    });
    expect(said(one)).toMatchObject({ kind: 'Note', isProblem: true });
  });

  it('gives every line that did not change as the same object, while a reply grows', () => {
    const begun: ReadonlyArray<ChatItem> = [
      prompt('p', 'Go'),
      read('a.txt', 'completed'),
      text('r', 'Done'),
      prompt('q', 'And now?'),
      read('b.txt', 'completed'),
    ];
    const shown = (reply: string) =>
      linesOf(
        { items: [...begun, text('s', reply)], agents: {} },
        { ...chat(), status: 'Working' },
        new Map(),
        [],
      );
    const before = shown('It');
    const after = shown('It works');
    expect(after).toHaveLength(6);
    for (const [index, line] of after.slice(0, -1).entries())
      expect(line).toBe(before[index]);
    expect(after.at(-1)).toMatchObject({ kind: 'Reply', text: 'It works' });
  });

  it('keeps what waits for its Computer or was refused, and starts no agent for it', () => {
    const first = {
      promptId: 'first',
      text: 'My list',
      files: [],
      at: 1,
      due: null,
    };
    const waiting = (saving: Unsent['saving'], promptId: string) => ({
      changeId: `${promptId}-change`,
      promptId,
      text: promptId,
      files: [],
      at: 1,
      saving,
      why: '',
    });
    const shown = (...unsent: ReadonlyArray<Unsent>) =>
      lines([], { status: 'Working', prompts: [first] }, {}, new Map(), unsent);
    expect(
      shown(waiting('queued', 'first'), waiting('failed', 'second')),
    ).toMatchObject([
      { kind: 'Said', saving: 'queued' },
      { kind: 'Said', saving: 'failed', changeId: 'second-change' },
    ]);
    expect(shown(waiting('sending', 'first')).at(-1)?.kind).toBe('Doing');
  });

  it('says what the agent does now, and nothing more once it writes', () => {
    const working = { status: 'Working' as const };
    expect(lines([prompt('p', 'Go')], working).at(-1)).toMatchObject({
      kind: 'Doing',
      text: 'Thinking…',
      since: 10,
    });
    expect(
      lines([], {
        ...working,
        prompts: [{ promptId: 'p', text: 'Go', files: [], at: 5, due: null }],
      }).at(-1),
    ).toMatchObject({ kind: 'Doing', text: 'Starting…', since: 5 });
    expect(
      lines([prompt('p', 'Go'), read('a.txt', 'running')], working).at(-1),
    ).toMatchObject({ kind: 'Steps', until: null });
    expect(
      lines([prompt('p', 'Go'), text('t', 'Hm', true)], working).at(-1),
    ).toMatchObject({ kind: 'Doing', text: 'Thinking…' });
    expect(
      lines([prompt('p', 'Go'), text('r', 'Do')], working).at(-1),
    ).toMatchObject({ kind: 'Reply', isWriting: true });
  });

  it.each([
    [end('interrupted'), 'Connect restarted before this was done.', false],
    [end('failed'), 'The agent gave up before this was done.', true],
    [end('failed', 'No credit'), 'No credit', true],
  ])('says how %j ended', (ended, said, isProblem) => {
    expect(lines([prompt('p', 'Go'), ended]).at(-1)).toMatchObject({
      kind: 'Note',
      text: said,
      isProblem,
    });
  });

  it('says once that it was stopped, on the reply it cut short', () => {
    const stopped = end('cancelled');
    expect(
      lines([prompt('p', 'Go'), text('r', 'So far'), stopped]),
    ).toMatchObject([{ kind: 'Said', isUnread: false }, { isStopped: true }]);
    expect(
      lines([prompt('p', 'Go'), read('a.txt', 'running'), stopped]).at(-1),
    ).toMatchObject({ kind: 'Stopped' });
  });

  it('says of what was said too late that it was never read', () => {
    expect(
      lines([
        prompt('p', 'Go'),
        text('r', 'So far'),
        end('cancelled'),
        prompt('q', 'And more'),
        { ...end('cancelled'), id: 'again' },
      ]),
    ).toMatchObject([
      { kind: 'Said', isUnread: false },
      { kind: 'Reply', isStopped: true },
      { kind: 'Said', text: 'And more', isUnread: true },
    ]);
  });

  it('ends with what waits for a yes or no, and says nothing is being done', () => {
    const ask = DELETE;
    expect(
      lines([prompt('p', 'Go')], { status: 'Waiting', asks: [ask] }).at(-1),
    ).toEqual({ key: 'ask/delete', kind: 'Ask', ask });
  });

  it('shows what was just asked before the agent has it, once, under one key', () => {
    const asked = {
      prompts: [{ promptId: '1', text: 'Go', files: [], at: 9, due: null }],
    };
    const before = lines([], asked);
    const after = lines(
      [prompt('p', 'Go')],
      asked,
      {},
      new Map(),
      [],
      new Map([['p', '1']]),
    );
    expect(before).toMatchObject([
      { kind: 'Said', text: 'Go', isUnread: false },
    ]);
    expect(after).toEqual(before);
  });

  it('tells two messages with only files apart, though neither says anything', () => {
    const file = (fileId: string) => ({
      fileId,
      name: `${fileId}.png`,
      mediaType: 'image/png',
      bytes: 1,
    });
    const asked = (promptId: string) => ({
      promptId,
      text: '',
      files: [file(promptId)],
      at: 9,
      due: null,
    });
    const shown = linesOf(
      { items: [prompt('p', '')], agents: {} },
      { ...chat('Working'), prompts: [asked('one'), asked('two')] },
      new Map(),
      [],
      new Map([['p', 'one']]),
    );
    expect(shown.filter(({ kind }) => kind === 'Said')).toHaveLength(2);
  });

  it('shows the same words asked a second time', () => {
    const again = {
      prompts: [{ promptId: '2', text: 'Go', files: [], at: 20, due: null }],
    };
    expect(kinds([prompt('p', 'Go'), end('completed')], again)).toEqual([
      'Said',
      'Said',
    ]);
  });

  const own = (
    id: string,
    tool: string,
    output: unknown,
    status: 'completed' | 'failed' = 'completed',
  ): ChatItem => ({
    ...at(id),
    type: 'tool',
    status,
    tool: {
      type: 'tool',
      id,
      name: tool,
      title: `connect: ${tool}`,
      kind: 'mcp',
      server: 'connect',
      tool,
      input: {},
    },
    result: {
      type: 'result',
      call: id,
      output: JSON.stringify(output),
      truncated: false,
      error: false,
    },
  });

  const planned = (scheduleId: string, time: string) => ({
    scheduleId,
    what: 'Clean up',
    when: `Every Monday at ${time}`,
  });

  const memory = { memoryId: 'm', text: 'Short' };

  it('shows what was scheduled and remembered as a card, each once, where it last changed', () => {
    const shown = lines([
      own('1', 'schedule', planned('a', '09:00')),
      own('2', 'schedule', planned('b', '10:00')),
      own('3', 'remember', memory),
      own('4', 'reschedule', planned('a', '11:00')),
      own('5', 'forget', memory),
    ]);
    expect(shown.map(({ key, kind }) => [key, kind])).toEqual([
      ['2', 'Planned'],
      ['4', 'Planned'],
      ['5', 'Remembered'],
    ]);
  });

  const cards = (computerId: string) => ({
    collection: 'Items',
    computerId,
    cards: [
      { id: 'one', title: 'A video', line: '9 min', picture: 'a b.jpg' },
      { id: 'two', title: 'Another', line: null, picture: null },
    ],
  });

  it('shows the things an App shows as cards, each time it does', () => {
    const show = (id: string) => own(id, 'todos_show_items', cards('ada-mini'));
    expect(lines([show('1'), show('2')])).toEqual(
      ['1', '2'].map((key) => ({
        key,
        kind: 'Shown',
        app: 'todos',
        tool: 'todos_show_items',
        shown: cards('ada-mini'),
        isFolded: false,
      })),
    );
  });

  it('folds a card that may be changed once two more things were said', () => {
    const interactive = { ...cards('ada-mini'), rows: [{}, {}] };
    const shown = own('1', 'todos_show_items', interactive);
    const folded = (...items: ReadonlyArray<ChatItem>) =>
      lines([prompt('a', 'First'), shown, ...items]).flatMap((line) =>
        line.kind === 'Shown' ? [line.isFolded] : [],
      );
    expect(folded()).toEqual([false]);
    expect(folded(prompt('b', 'Second'))).toEqual([false]);
    expect(folded(prompt('b', 'Second'), prompt('c', 'Third'))).toEqual([true]);
  });

  const from = (
    computerId: string,
    link: Connection['link'] = 'Online',
    apps = props().apps,
  ) => {
    const given = props();
    const running = {
      id: 'todos',
      serverSha256: null,
      status: { _tag: 'Running' as const, key: 'k 1' },
      local: null,
    };
    return shownFrom(
      {
        ...given,
        apps,
        connections: {
          connectServer: 'connect-1',
          computers: {
            'ada-mini': { link, seen: { apps: [running], leftBehind: [] } },
          },
        },
        computers: [
          given.computer,
          { ...given.computer, computerId: 'ada-macbook', name: 'Ada-MacBook' },
        ],
      },
      {
        key: '1',
        kind: 'Shown',
        app: 'todos',
        tool: 'todos_show_items',
        shown: cards(computerId),
        isFolded: false,
      },
    );
  };

  it('has the pictures of cards from their Computer, while it is here', () => {
    expect(from('ada-mini')).toMatchObject({
      label: 'From Todos',
      isOpenable: true,
      elsewhere: null,
      rows: [
        {
          thing: { collection: 'Items', id: 'one', computerId: 'ada-mini' },
          hasPicture: true,
          address: 'https://ada-mini.test/apps/todos/files/a%20b.jpg?key=k%201',
        },
        { hasPicture: false, address: null },
      ],
    });
    expect(from('ada-mini', 'Unreached').rows[0]).toMatchObject({
      hasPicture: true,
      address: null,
    });
  });

  it('names the Computer of cards when it is another one', () => {
    expect(from('ada-macbook').elsewhere).toBe('Ada-MacBook');
    expect(from('gone').elsewhere).toBe('a Computer that was removed');
  });

  it('opens no card of an App that runs nowhere', () => {
    expect(from('ada-mini', 'Online', [])).toMatchObject({
      label: 'From todos',
      isOpenable: false,
    });
  });

  it('counts a tool of its own as a step when nothing came of it', () => {
    expect(
      lines([
        own('1', 'schedule', planned('a', '09:00'), 'failed'),
        own('2', 'remember', { what: 'else' }),
        own('3', 'schedules', []),
      ]),
    ).toMatchObject([{ kind: 'Steps', count: 3 }]);
  });

  it('shows what it did by itself as a run, before and after it began', () => {
    const waiting = {
      prompts: [{ promptId: '1', text: 'Go', files: [], at: 9, due: 5 }],
    };
    expect(lines([], waiting)).toEqual([
      { key: 'prompt/1', kind: 'Run', text: 'Go', due: 5, at: 9 },
    ]);
    expect(
      lines(
        [prompt('p', 'Go')],
        waiting,
        {},
        new Map([['p', 5]]),
        [],
        new Map([['p', '1']]),
      ),
    ).toEqual([{ key: 'prompt/1', kind: 'Run', text: 'Go', due: 5, at: 10 }]);
  });
});

describe('when it did something by itself', () => {
  it('is said once, and that it was late only when it was', () => {
    const due = new Date(2026, 0, 5, 9, 0).getTime();
    const minutes = (count: number) => due + count * 60_000;
    expect(ranLine(due, minutes(5))).not.toContain('late');
    expect(ranLine(due, minutes(6))).toMatch(/09:00 · done late, .*09:06/);
  });

  it('is known from what it was told, once that is known', () => {
    const read = (value: unknown) =>
      ({ messages: { value } }) as unknown as Parameters<
        typeof duesIn
      >[0]['data'];
    expect(duesIn({ data: read({ _tag: 'Pending' }) }).size).toBe(0);
    expect([
      ...duesIn({
        data: read({
          _tag: 'Success',
          value: [
            { id: 'p', due: 5 },
            { id: 'q', due: null },
          ],
        }),
      }),
    ]).toEqual([['p', 5]]);
  });
});
