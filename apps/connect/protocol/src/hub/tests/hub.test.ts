import { Schema } from 'effect';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { describe, expect, it } from 'vitest';
import {
  Connection,
  CreatedToken,
  McpLink,
  McpToken,
  PluginEntry,
  splitTool,
  toolOf,
} from '../index.js';

const HASH = 'a'.repeat(64);

describe("the Hub's calls", () => {
  it('reads every Computer and Plugin list entry any version wrote', async () => {
    await expectUpgradable(Connection);
    await expectUpgradable(PluginEntry);
    await expectUpgradable(McpToken);
    await expectUpgradable(CreatedToken);
    await expectUpgradable(McpLink);
  });

  it('names a tool of the one MCP <plugin>__<tool>, and reads it back at the first separator', () => {
    expect(toolOf('todos', 'set_done')).toBe('todos__set_done');
    expect(splitTool('todos__set_done')).toEqual({
      plugin: 'todos',
      tool: 'set_done',
    });
    expect(splitTool('my-app__a__b')).toEqual({
      plugin: 'my-app',
      tool: 'a__b',
    });
    for (const name of ['computers', '__x', 'todos__', 'todos_x'])
      expect(splitTool(name)).toBeNull();
  });

  it('reads a v7 Computer without its Tunnel URL or key, each Plugin on and at no known Version', () => {
    const read = Schema.decodeUnknownSync(Connection.schema)({
      _v: 'v7',
      id: 'c1',
      name: 'Ada',
      displayName: null,
      version: '0.0.7',
      url: 'https://c1.tunnel.test',
      key: 'secret',
      lastSeen: 1,
      outdated: false,
      plugins: [
        {
          plugin: 'todos',
          runner: 'process',
          running: true,
          hash: HASH,
          status: null,
        },
      ],
    });
    expect(read).not.toHaveProperty('url');
    expect(read).not.toHaveProperty('key');
    expect(read.plugins).toEqual([
      {
        plugin: 'todos',
        runner: 'process',
        running: true,
        on: true,
        version: null,
        status: null,
        title: null,
        update: null,
      },
    ]);
  });

  it('reads a v8 Computer as of no known kind, each Plugin with no reported title or update', () => {
    const read = Schema.decodeUnknownSync(Connection.schema)({
      _v: 'v8',
      id: 'c1',
      name: 'Ada',
      displayName: null,
      version: '0.0.9',
      lastSeen: 1,
      outdated: false,
      plugins: [
        {
          plugin: 'todos',
          runner: 'process',
          running: true,
          on: true,
          version: '1.0.0',
          status: { _tag: 'Ready' },
        },
      ],
    });
    expect(read.kind).toBeNull();
    expect(read.plugins).toEqual([
      {
        plugin: 'todos',
        runner: 'process',
        running: true,
        on: true,
        version: '1.0.0',
        status: { _tag: 'Ready' },
        title: null,
        update: null,
      },
    ]);
  });
});
