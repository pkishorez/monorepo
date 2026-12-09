import { Schema } from 'effect';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { describe, expect, it } from 'vitest';
import { Answer, Report } from '../contract/index.js';

const HASH = 'a'.repeat(64);

describe('the Heartbeat', () => {
  it('reads every Report and Answer any version wrote', async () => {
    await expectUpgradable(Report);
    await expectUpgradable(Answer);
  });

  it('reads a v2 Report: each Plugin keeps its Status', () => {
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
      todos: { _tag: 'Starting', line: 'opening database' },
      bot: { _tag: 'Failed', why: 'exited with 1' },
    });
  });

  it('reads a v4 Report and drops its Local Plugins', () => {
    const report = Schema.decodeUnknownSync(Report.schema)({
      _v: 'v4',
      id: 'c1',
      name: 'main',
      version: '0.0.7',
      url: null,
      key: 'k',
      statuses: {},
      locals: [
        {
          name: 'notes',
          title: 'Notes',
          about: 'My notes.',
          hash: HASH,
          uses: ['todos'],
          files: { 'ui.html': HASH },
        },
      ],
    });
    expect(report).toEqual({
      id: 'c1',
      name: 'main',
      version: '0.0.7',
      url: null,
      key: 'k',
      statuses: {},
    });
  });

  it('reads a v2 Answer: each Plugin runs once on its Computer', () => {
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
    expect(answer.plugins).toEqual([
      {
        plugin: 'todos',
        runner: 'process',
        running: true,
        version: {
          hash: HASH,
          url: 'https://r/todos.mjs',
          minCli: '0.0.0',
          fresh: false,
        },
      },
    ]);
    expect(answer.computers[0]?.plugins).toEqual([
      {
        plugin: 'todos',
        hash: HASH,
        about: 'To-dos',
        mcp: true,
        status: { _tag: 'Ready' },
      },
    ]);
  });

  it('reads a v3 Answer and a v5 Report: only each default Instance is kept', () => {
    const release = {
      hash: HASH,
      url: 'https://r/todos.mjs',
      minConnect: '0.0.6',
    };
    const answer = Schema.decodeUnknownSync(Answer.schema)({
      _v: 'v3',
      instances: [
        {
          plugin: 'todos',
          name: 'default',
          runner: 'docker',
          running: false,
          release,
        },
        {
          plugin: 'todos',
          name: 'work',
          runner: 'process',
          running: true,
          release,
        },
      ],
      computers: [
        {
          id: 'c1',
          name: 'Ada',
          url: null,
          key: 'k',
          lastSeen: 1,
          reachable: false,
          instances: [
            {
              plugin: 'todos',
              name: 'work',
              hash: HASH,
              about: 'To-dos',
              mcp: true,
              status: null,
            },
            {
              plugin: 'todos',
              name: 'default',
              hash: HASH,
              about: 'To-dos',
              mcp: true,
              status: { _tag: 'Ready' },
            },
          ],
        },
      ],
    });
    expect(answer.plugins).toEqual([
      {
        plugin: 'todos',
        runner: 'docker',
        running: false,
        version: {
          hash: HASH,
          url: 'https://r/todos.mjs',
          minCli: '0.0.6',
          fresh: false,
        },
      },
    ]);
    expect(answer.computers[0]?.plugins).toEqual([
      {
        plugin: 'todos',
        hash: HASH,
        about: 'To-dos',
        mcp: true,
        status: { _tag: 'Ready' },
      },
    ]);
    const report = Schema.decodeUnknownSync(Report.schema)({
      _v: 'v5',
      id: 'c1',
      name: 'Ada',
      version: '0.0.6',
      url: null,
      key: 'k',
      statuses: {
        todos: { default: { _tag: 'Ready' }, work: { _tag: 'Preparing' } },
        notes: { work: { _tag: 'Preparing' } },
      },
    });
    expect(report.statuses).toEqual({ todos: { _tag: 'Ready' } });
  });
});
