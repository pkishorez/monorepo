import { Schema } from 'effect';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { describe, expect, it } from 'vitest';
import { Connection, PluginEntry } from '../index.js';

const HASH = 'a'.repeat(64);

describe("the Hub's calls", () => {
  it('reads every Computer and Plugin list entry any version wrote', async () => {
    await expectUpgradable(Connection);
    await expectUpgradable(PluginEntry);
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
      },
    ]);
  });
});
