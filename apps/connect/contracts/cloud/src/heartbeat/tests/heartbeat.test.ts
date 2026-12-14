import { Schema } from 'effect';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { describe, expect, it } from 'vitest';
import { Answer, Report } from '../index.js';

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
    expect(report.plugins).toEqual({
      todos: {
        version: '',
        title: 'todos',
        status: { _tag: 'Starting', line: 'opening database' },
        update: null,
      },
      bot: {
        version: '',
        title: 'bot',
        status: { _tag: 'Failed', why: 'exited with 1' },
        update: null,
      },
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
      kind: null,
      plugins: {},
    });
  });

  it('reads an Answer from before v6 as one that says to run nothing, since it names no Source', () => {
    const answer = Schema.decodeUnknownSync(Answer.schema)({
      _v: 'v3',
      instances: [
        {
          plugin: 'todos',
          name: 'default',
          runner: 'docker',
          running: false,
          release: {
            hash: HASH,
            url: 'https://r/todos.mjs',
            minConnect: '0.0.6',
          },
        },
      ],
      computers: [],
    });
    expect(answer).toEqual({ plugins: [] });
  });

  it('reads a v6 Answer: each Plugin with its Source, on or off, and its Credential', () => {
    const run = {
      plugin: 'todos',
      source: {
        _tag: 'GitHub',
        owner: 'ada',
        repo: 'plugins',
        plugin: 'todos',
      },
      official: true,
      on: false,
      running: true,
      runner: 'process',
      credential: 'token',
    };
    expect(
      Schema.decodeUnknownSync(Answer.schema)({ _v: 'v6', plugins: [run] }),
    ).toEqual({ plugins: [run] });
  });

  it('reads a v5 Report: only each default Instance is kept, and no Version is running', () => {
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
    expect(report.plugins).toEqual({
      todos: {
        version: '',
        title: 'todos',
        status: { _tag: 'Ready' },
        update: null,
      },
    });
  });

  it('reads a v7 Report: each Plugin keeps its Status and Version, titled by its name, on a Computer of no known kind', () => {
    const report = Schema.decodeUnknownSync(Report.schema)({
      _v: 'v7',
      id: 'c1',
      name: 'Ada',
      version: '0.0.7',
      url: null,
      key: 'k',
      statuses: { todos: { _tag: 'Ready' } },
      versions: { todos: '0.0.3' },
    });
    expect(report.kind).toBeNull();
    expect(report.plugins).toEqual({
      todos: {
        version: '0.0.3',
        title: 'todos',
        status: { _tag: 'Ready' },
        update: null,
      },
    });
  });

  it('reads a v8 Report: each Plugin with its Version, title, reach, Status and a held-back update', () => {
    const v8 = {
      id: 'c1',
      name: 'Ada',
      version: '0.0.7',
      url: null,
      key: 'k',
      kind: 'mac',
      plugins: {
        bot: {
          version: '0.1.0',
          title: 'Bot',
          reach: 'all',
          status: { _tag: 'Ready' },
          update: '0.2.0 not taken: it cannot read your stored data',
        },
      },
    };
    expect(
      Schema.decodeUnknownSync(Report.schema)({ _v: 'v8', ...v8 }),
    ).toEqual(v8);
  });
});
