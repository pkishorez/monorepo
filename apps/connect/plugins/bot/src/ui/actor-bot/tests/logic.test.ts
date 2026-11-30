import { describe, expect, it } from 'vitest';
import {
  blockOf,
  byPlugin,
  droppedKeys,
  mcpCountOf,
  picksFrom,
} from '../logic/shared/index.ts';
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
    expect(droppedKeys(['ada/default', 'mini/default'], [ada])).toEqual([
      'mini/default',
    ]);
    expect(droppedKeys(['ada/default'], [ada])).toEqual([]);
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

describe('the Chats sidebar', () => {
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
  const sidebar = (online: boolean) =>
    ({
      props: {
        instances: [ada, mini],
        online,
        current: { key: 'ada/default', chat: 'b' },
      },
      data: {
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

  it('has a section per Instance, its chats newest first, the current one marked', () => {
    const [first, second] = sectionsOf(sidebar(true));
    expect(first?.path).toBe('ada-macbook/bot/default');
    expect(first?.chats.map((each) => [each.title, each.current])).toEqual([
      ['New chat', true],
      ['a', false],
    ]);
    expect(second?.path).toBe('studio-mini/bot/default · offline');
    expect(second?.stale).toBe(true);
  });

  it('marks every section stale while this device is offline', () => {
    expect(sectionsOf(sidebar(false)).every((each) => each.stale)).toBe(true);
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
