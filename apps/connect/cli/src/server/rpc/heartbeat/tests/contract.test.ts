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
