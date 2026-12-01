import { describe, expect, it } from 'vitest';
import {
  blockOf,
  byPlugin,
  chatRouteOf,
  droppedKeys,
  mcpCountOf,
  openChatOf,
  picksFrom,
  toolsLineOf,
  webFrom,
} from '../logic/shared/index.ts';
import {
  toolLineOf,
  toolsSummaryOf,
} from '../chat/actor-chat/logic/shared/index.ts';
import { sectionsOf } from '../children/actor-chats/logic/shared/index.ts';

const ada = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' as const },
  reachable: true,
};

describe('which saved chats go', () => {
  it('drops only the Instances a live list no longer has', () => {
    expect(
      droppedKeys(['ada/default', 'mini/default'], ['ada/default']),
    ).toEqual(['mini/default']);
    expect(droppedKeys(['ada/default'], ['ada/default'])).toEqual([]);
  });
});

describe('what a write is refused for', () => {
  it('refuses while this device is offline, before anything else', () => {
    expect(blockOf(false, ada)).toBe('Offline');
  });

  it('refuses while the Computer is unreachable', () => {
    expect(blockOf(true, { ...ada, reachable: false })).toBe('Away');
  });

  it('refuses while the Instance is not Ready, or not listed', () => {
    expect(
      blockOf(true, { ...ada, status: { _tag: 'Starting', line: null } }),
    ).toBe('NotRunning');
    expect(blockOf(true, null)).toBe('NotRunning');
  });

  it('allows writes to a reachable, Ready Instance while online', () => {
    expect(blockOf(true, ada)).toBeNull();
  });
});

describe('a chat’s place in the URL', () => {
  it('is a page under bot, by its Instance and id, and reads back the same', () => {
    const route = chatRouteOf({ key: 'ada/default', chat: 'c1' });
    expect(route).toEqual({
      _tag: 'bot',
      page: { _tag: 'Chat', computer: 'ada', name: 'default', chat: 'c1' },
    });
    expect(openChatOf(route)).toEqual({ key: 'ada/default', chat: 'c1' });
  });

  it('names no chat on the list itself, or on another page', () => {
    expect(openChatOf({})).toBeNull();
    expect(openChatOf({ page: { _tag: 'Settings' } })).toBeNull();
  });
});

describe('the Chats panel', () => {
  const mini = {
    ...ada,
    computer: 'mini',
    computerName: 'studio mini',
    reachable: false,
  };
  const chat = (key: string, id: string, lastActivity: number) => ({
    key,
    id,
    title: id === 'b' ? '' : id,
    lastActivity,
    state: 'idle',
  });
  const computerOf = (instance: typeof ada) => ({
    id: instance.computer,
    name: instance.computerName,
    reachable: instance.reachable,
    instances: [
      {
        name: instance.name,
        status: instance.status,
        reachable: instance.reachable,
      },
    ],
  });
  const panel = (online: boolean) =>
    ({
      props: {
        keys: ['ada/default', 'mini/default'],
        current: { key: 'ada/default', chat: 'b' },
      },
      data: {
        instances: {
          value: {
            online,
            live: true,
            savedAt: 1,
            origins: {},
            computers: [computerOf(ada), computerOf(mini)],
          },
        },
        chats: {
          value: {
            _tag: 'Success',
            value: [
              chat('ada/default', 'a', 1),
              chat('ada/default', 'b', 3),
              chat('mini/default', 'c', 2),
            ],
          },
        },
      },
    }) as unknown as Parameters<typeof sectionsOf>[0];
  it('has a group per Instance, its chats newest first, the open one marked', () => {
    const [first, second] = sectionsOf(panel(true));
    expect(first).toMatchObject({
      computerName: 'Ada-MacBook',
      name: 'default',
      suffix: '',
    });
    expect(first?.chats.map((each) => [each.title, each.current])).toEqual([
      ['New chat', true],
      ['a', false],
    ]);
    expect(second?.suffix).toBe('offline');
    expect(second?.stale).toBe(true);
  });

  it('marks every group stale while this device is offline', () => {
    expect(sectionsOf(panel(false)).every((each) => each.stale)).toBe(true);
  });
});

describe('the MCP picker', () => {
  const mcp = (instance: string, available: boolean) => ({
    computer: 'ada',
    computerName: 'Ada-MacBook',
    plugin: 'todos',
    instance,
    about: 'To-dos',
    available,
    why: available ? null : 'Failed: Docker is not available',
  });

  it('groups by Plugin and keeps only available picks', () => {
    const mcps = [mcp('work', true), mcp('home', false)];
    expect(byPlugin(mcps)).toHaveLength(1);
    expect(picksFrom(mcps, ['ada/todos/work', 'ada/todos/home'])).toEqual([
      { computer: 'ada', plugin: 'todos', instance: 'work' },
    ]);
  });

  it('counts MCPs in words', () => {
    expect([0, 1, 2].map(mcpCountOf)).toEqual(['No MCPs', '1 MCP', '2 MCPs']);
  });
});

describe('the web tools of the picker', () => {
  it('reads which web tools are checked', () => {
    expect(webFrom(['search', 'fetch'])).toEqual({ search: true, fetch: true });
    expect(webFrom(['fetch'])).toEqual({ search: false, fetch: true });
    expect(webFrom([])).toEqual({ search: false, fetch: false });
  });

  it('says what a chat may use under its title', () => {
    const on = { search: true, fetch: true };
    const off = { search: false, fetch: false };
    expect(toolsLineOf(on, 2)).toBe('Web · 2 MCPs');
    expect(toolsLineOf(on, 0)).toBe('Web');
    expect(toolsLineOf({ search: true, fetch: false }, 1)).toBe(
      'Web search · 1 MCP',
    );
    expect(toolsLineOf({ search: false, fetch: true }, 0)).toBe('Web pages');
    expect(toolsLineOf(off, 0)).toBe('No MCPs');
    expect(toolsLineOf(off, 3)).toBe('3 MCPs');
  });
});

describe('a tool line in the thread', () => {
  const tool = (tool: string, input: object | string, over: object = {}) => ({
    _tag: 'Tool' as const,
    id: 'c',
    computer: '',
    plugin: '',
    instance: '',
    tool,
    input: typeof input === 'string' ? input : JSON.stringify(input),
    output: 'done',
    failed: false,
    ...over,
  });

  it('reads a web search as a sentence, as it runs, ends and fails', () => {
    const search = { query: 'Connect release notes' };
    expect(toolLineOf(tool('WebSearch', search, { output: null }))).toBe(
      'Searching the web for “Connect release notes”',
    );
    expect(toolLineOf(tool('WebSearch', search))).toBe(
      'Searched the web for “Connect release notes”',
    );
    expect(toolLineOf(tool('WebSearch', search, { failed: true }))).toBe(
      'Couldn’t search the web for “Connect release notes”',
    );
    expect(toolLineOf(tool('WebSearch', '{"que', { output: null }))).toBe(
      'Searching the web',
    );
  });

  it('reads a web page by its host and path', () => {
    const page = {
      url: 'https://www.example.com/docs/start?x=1',
      prompt: 'Sum',
    };
    expect(toolLineOf(tool('WebFetch', page))).toBe(
      'Read example.com/docs/start',
    );
    expect(toolLineOf(tool('WebFetch', { url: 'https://example.com/' }))).toBe(
      'Read example.com',
    );
    expect(toolLineOf(tool('WebFetch', page, { output: null }))).toBe(
      'Reading example.com/docs/start',
    );
    expect(toolLineOf(tool('WebFetch', '', { output: null }))).toBe(
      'Reading a web page',
    );
  });

  it('keeps an MCP tool as its Plugin and name, and another tool by its name', () => {
    expect(
      toolLineOf(tool('list_todos', {}, { computer: 'ada', plugin: 'todos' })),
    ).toBe('todos · list_todos');
    expect(toolLineOf(tool('Bash', { command: 'ls\n-la' }))).toBe('Bash ls');
  });
});

describe('a run of tools in the thread, in one line', () => {
  const tool = (tool: string, over: object = {}) => ({
    _tag: 'Tool' as const,
    id: tool,
    computer: '',
    plugin: '',
    instance: '',
    tool,
    input: JSON.stringify({ query: 'q', url: 'https://example.com/a' }),
    output: 'done',
    failed: false,
    ...over,
  });
  const searches = (count: number) =>
    Array.from({ length: count }, () => tool('WebSearch'));
  const mcp = tool('list_todos', { computer: 'ada', plugin: 'todos' });

  it('counts what was done, the web first', () => {
    expect(toolsSummaryOf(searches(5))).toEqual({
      line: 'Searched the web 5 times',
      failed: null,
      step: 'done',
      web: true,
    });
    expect(toolsSummaryOf(searches(2)).line).toBe('Searched the web twice');
    expect(toolsSummaryOf([...searches(1), tool('WebFetch')]).line).toBe(
      'Searched the web once and read 1 page',
    );
    expect(
      toolsSummaryOf([tool('WebFetch'), tool('WebFetch'), mcp, mcp, mcp]),
    ).toMatchObject({ line: 'Read 2 pages and used 3 tools', web: false });
    expect(toolsSummaryOf([...searches(2), tool('WebFetch'), mcp]).line).toBe(
      'Searched the web twice, read 1 page and used 1 tool',
    );
  });

  it('says one tool as its own line', () => {
    expect(toolsSummaryOf([mcp])).toEqual({
      line: 'todos · list_todos',
      failed: null,
      step: 'done',
      web: false,
    });
  });

  it('says the tool that runs while one does', () => {
    expect(
      toolsSummaryOf([...searches(2), tool('WebFetch', { output: null })]),
    ).toMatchObject({ line: 'Reading example.com/a', step: 'running' });
  });

  it('says how many failed once all are done', () => {
    expect(
      toolsSummaryOf([...searches(3), tool('WebSearch', { failed: true })]),
    ).toMatchObject({
      line: 'Searched the web 4 times',
      failed: '1 failed',
      step: 'failed',
    });
    expect(toolsSummaryOf([tool('WebSearch', { failed: true })])).toEqual({
      line: 'Couldn’t search the web for “q”',
      failed: null,
      step: 'failed',
      web: true,
    });
  });
});
