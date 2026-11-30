import { Schema } from 'effect';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { describe, expect, it } from 'vitest';
import {
  Answer,
  minConnectFor,
  ReleaseLog,
  Report,
} from '../contract/index.js';

const HASH = 'a'.repeat(64);

const release = {
  hash: HASH,
  line: 'The first sample Plugin',
  minConnect: '0.0.6',
  about: 'Says back what it is told.',
  mcp: true,
};

const decodeLog = Schema.decodeUnknownSync(ReleaseLog);

describe('the Release Log', () => {
  it('reads the Plugin and its Releases, the latest last', () => {
    const log = decodeLog({
      name: 'sample',
      enabledByDefault: false,
      releases: [release, { ...release, hash: 'b'.repeat(64) }],
    });
    expect(log.releases.at(-1)?.hash).toBe('b'.repeat(64));
  });

  it('refuses a log with no Release, or a Release it cannot trust', () => {
    const log = {
      name: 'sample',
      enabledByDefault: false,
      releases: [release],
    };
    for (const wrong of [
      { ...log, releases: [] },
      { ...log, name: 'Sample' },
      { ...log, releases: [{ ...release, hash: 'nope' }] },
      { ...log, releases: [{ ...release, minConnect: '1.2' }] },
      { ...log, releases: [{ ...release, minConnect: 'latest' }] },
      { ...log, releases: [{ ...release, line: '   ' }] },
      { ...log, releases: [{ ...release, about: '' }] },
      { ...log, releases: [{ hash: HASH, line: 'old shape' }] },
      [{ hash: HASH, line: 'old shape' }],
    ])
      expect(() => decodeLog(wrong)).toThrow();
  });

  it('takes a prerelease minConnect', () => {
    expect(
      decodeLog({
        name: 'sample',
        enabledByDefault: true,
        releases: [{ ...release, minConnect: '0.13.0-next.1' }],
      }).releases[0].minConnect,
    ).toBe('0.13.0-next.1');
  });
});

describe('a new Release’s minConnect', () => {
  const log = (minConnect: string) =>
    decodeLog({
      name: 'sample',
      enabledByDefault: false,
      releases: [{ ...release, minConnect }],
    });

  it('is ke-connect’s own version for a Plugin’s first Release', () => {
    expect(minConnectFor({ log: null, asked: null, connect: '0.0.6' })).toEqual(
      { minConnect: '0.0.6' },
    );
  });

  it('carries over from the Release before it', () => {
    expect(
      minConnectFor({ log: log('0.0.4'), asked: null, connect: '0.0.6' }),
    ).toEqual({ minConnect: '0.0.4' });
  });

  it('rises to --min-connect, up to ke-connect’s own version', () => {
    expect(
      minConnectFor({ log: log('0.0.4'), asked: '0.0.6', connect: '0.0.6' }),
    ).toEqual({ minConnect: '0.0.6' });
    expect(
      minConnectFor({ log: null, asked: '0.0.5', connect: '0.0.6' }),
    ).toEqual({ minConnect: '0.0.5' });
  });

  it('refuses one newer than ke-connect, lower than before, or not a version', () => {
    for (const given of [
      { log: log('0.0.4'), asked: '0.1.0', connect: '0.0.6' },
      { log: null, asked: '0.0.7', connect: '0.0.6' },
      { log: log('0.0.4'), asked: '0.0.3', connect: '0.0.6' },
      { log: null, asked: 'next', connect: '0.0.6' },
      { log: log('0.0.4'), asked: '0.0.6-next.1', connect: '0.0.5' },
    ])
      expect(minConnectFor(given)).toHaveProperty('refused');
  });
});

describe('the Heartbeat', () => {
  it('reads every Report and Answer any version wrote', async () => {
    await expectUpgradable(Report);
    await expectUpgradable(Answer);
  });

  it('reads a v2 Report: each Plugin Status becomes its default Instance’s', () => {
    const report = Schema.decodeUnknownSync(Report.schema)({
      _v: 'v2',
      id: 'c1',
      name: 'main',
      version: '0.0.6',
      url: null,
      key: 'k',
      statuses: {
        todos: { state: 'Starting', detail: 'opening database' },
        bot: { state: 'Failed', detail: 'exited with 1' },
      },
    });
    expect(report.statuses).toEqual({
      todos: { default: { _tag: 'Starting', line: 'opening database' } },
      bot: { default: { _tag: 'Failed', why: 'exited with 1' } },
    });
  });

  it('reads a v2 Answer: each Plugin runs as its default Instance', () => {
    const answer = Schema.decodeUnknownSync(Answer.schema)({
      _v: 'v2',
      plugins: { todos: { hash: HASH, url: 'https://r/todos.mjs' } },
      computers: [
        {
          id: 'c1',
          name: 'Ada',
          url: null,
          key: 'k',
          lastSeen: 1,
          reachable: false,
          plugins: { todos: { hash: HASH, about: 'To-dos', mcp: true } },
          statuses: { todos: { state: 'Ready', detail: null } },
        },
      ],
    });
    expect(answer.instances).toEqual([
      {
        plugin: 'todos',
        name: 'default',
        runner: 'process',
        running: true,
        release: {
          hash: HASH,
          url: 'https://r/todos.mjs',
          minConnect: '0.0.0',
        },
      },
    ]);
    expect(answer.computers[0]?.instances).toEqual([
      {
        plugin: 'todos',
        name: 'default',
        hash: HASH,
        about: 'To-dos',
        mcp: true,
        status: { _tag: 'Ready' },
      },
    ]);
  });
});
