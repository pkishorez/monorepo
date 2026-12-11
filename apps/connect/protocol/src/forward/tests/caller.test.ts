import { describe, expect, it } from 'vitest';
import {
  type Caller,
  type Door,
  isOfficial,
  mayCall,
  pluginCaller,
} from '../index.js';

const DOORS: ReadonlyArray<Door> = ['ui', 'rpc', 'files', 'mcp', 'restart'];

const you: Caller = { _tag: 'You' };

const todos: Caller = { _tag: 'Plugin', name: 'todos' };

const bot: Caller = { _tag: 'Bot' };

describe('who may call a Plugin', () => {
  it('lets You call every Plugin through every door', () => {
    for (const plugin of ['todos', 'notes', 'bot'])
      for (const door of DOORS)
        expect(mayCall(you, { plugin, door })).toBe(true);
  });

  it('lets a Plugin call itself through every door', () => {
    for (const door of DOORS)
      expect(mayCall(todos, { plugin: 'todos', door })).toBe(true);
  });

  it('refuses a Plugin calling another Plugin', () => {
    for (const door of DOORS)
      expect(mayCall(todos, { plugin: 'notes', door })).toBe(false);
  });

  it("lets the Bot call every Plugin's MCP", () => {
    for (const plugin of ['todos', 'notes', 'bot'])
      expect(mayCall(bot, { plugin, door: 'mcp' })).toBe(true);
  });

  it('refuses the Bot every door but MCP', () => {
    for (const door of DOORS.filter((each) => each !== 'mcp'))
      expect(mayCall(bot, { plugin: 'todos', door })).toBe(false);
  });

  it("makes the official bot that asks for reach 'all' the Bot", () => {
    expect(pluginCaller({ name: 'bot', reach: 'all', official: true })).toEqual(
      bot,
    );
  });

  it("knows Connect's own bot by its Source", () => {
    const from = (owner: string, repo: string, plugin: string) =>
      isOfficial({ _tag: 'GitHub', owner, repo, plugin });
    expect(from('pkishorez', 'monorepo', 'bot')).toBe(true);
    expect(from('pkishorez', 'monorepo', 'todos')).toBe(false);
    expect(from('pkishorez', 'other', 'bot')).toBe(false);
    expect(from('eve', 'monorepo', 'bot')).toBe(false);
    expect(isOfficial({ _tag: 'Folder', path: '/home/ada/plugins/bot' })).toBe(
      true,
    );
    expect(isOfficial({ _tag: 'Folder', path: '/home/ada/bot/todos' })).toBe(
      false,
    );
  });

  it("refuses reach 'all' to any Plugin but the official bot", () => {
    for (const plugin of [
      { name: 'notes', reach: 'all' as const, official: false },
      { name: 'notes', reach: 'all' as const, official: true },
      { name: 'bot', reach: 'all' as const, official: false },
      { name: 'bot', official: true },
    ]) {
      const caller = pluginCaller(plugin);
      expect(caller).toEqual({ _tag: 'Plugin', name: plugin.name });
      expect(mayCall(caller, { plugin: 'todos', door: 'mcp' })).toBe(false);
      expect(mayCall(caller, { plugin: 'todos', door: 'rpc' })).toBe(false);
    }
  });
});
