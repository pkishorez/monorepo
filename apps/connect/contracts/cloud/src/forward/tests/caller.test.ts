import { describe, expect, it } from 'vitest';
import type { Caller } from '@kestack/connect-plugin-contract/shared';
import { Door, isOfficial, mayCall, pluginCaller } from '../index.js';

const DOORS: ReadonlyArray<Door> = [...Door.literals];

const HUB: ReadonlyArray<Door> = ['agents', 'chats'];

const PLUGIN_DOORS = DOORS.filter((door) => !HUB.includes(door));

const you: Caller = { _tag: 'You' };

const todos: Caller = { _tag: 'Plugin', name: 'todos' };

const bot: Caller = { _tag: 'Bot' };

const chat: Caller = { _tag: 'Chat', plugin: 'todos', computer: 'c1' };

describe('who may call a Plugin', () => {
  it('lets You call every Plugin through every door', () => {
    for (const plugin of ['todos', 'notes', 'bot'])
      for (const door of DOORS)
        expect(mayCall(you, { plugin, door })).toBe(true);
  });

  it('lets a Plugin call itself through every door but the Hub’s', () => {
    for (const door of PLUGIN_DOORS)
      expect(mayCall(todos, { plugin: 'todos', door })).toBe(true);
  });

  it('lets only You reach a Computer’s agents and Chats', () => {
    const connect: Caller = { _tag: 'Plugin', name: 'connect' };
    const onTarget: Caller = {
      _tag: 'Chat',
      plugin: 'connect',
      computer: 'c1',
    };
    for (const door of HUB) {
      expect(mayCall(you, { plugin: 'connect', door })).toBe(true);
      for (const caller of [todos, connect, bot, chat, onTarget]) {
        expect(mayCall(caller, { plugin: 'connect', door })).toBe(false);
        expect(
          mayCall(caller, { plugin: 'connect', door, computer: 'c1' }),
        ).toBe(false);
        expect(mayCall(caller, { plugin: 'todos', door })).toBe(false);
      }
    }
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

  it("lets a Chat call only its Plugin's MCP on its Target", () => {
    expect(
      mayCall(chat, { plugin: 'todos', door: 'mcp', computer: 'c1' }),
    ).toBe(true);
  });

  it('refuses a Chat another Computer, another Plugin, every door but MCP, or no Computer named', () => {
    expect(
      mayCall(chat, { plugin: 'todos', door: 'mcp', computer: 'c2' }),
    ).toBe(false);
    expect(
      mayCall(chat, { plugin: 'notes', door: 'mcp', computer: 'c1' }),
    ).toBe(false);
    expect(mayCall(chat, { plugin: 'todos', door: 'mcp' })).toBe(false);
    for (const door of DOORS.filter((each) => each !== 'mcp'))
      expect(mayCall(chat, { plugin: 'todos', door, computer: 'c1' })).toBe(
        false,
      );
  });

  it("makes the official bot that asks for reach 'all' the Bot", () => {
    expect(pluginCaller({ name: 'bot', reach: 'all', official: true })).toEqual(
      bot,
    );
  });

  it('knows an official Plugin by its Source', () => {
    expect(isOfficial({ _tag: 'Official', plugin: 'bot' })).toBe(true);
    expect(
      isOfficial({
        _tag: 'GitHub',
        owner: 'pkishorez',
        repo: 'monorepo',
        plugin: 'bot',
      }),
    ).toBe(false);
    expect(isOfficial({ _tag: 'Folder', path: '/home/ada/plugins/bot' })).toBe(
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
