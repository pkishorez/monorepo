import { describe, expect, it } from 'vitest';
import {
  type Computer,
  type Instance,
  NOTHING_SAVED,
  type Saved,
} from '../../../logic/shared/index.ts';
import { computerRowsOf } from '../logic/shared/index.ts';

const instance = (
  plugin: string,
  name: string,
  status: Instance['status'],
  running = true,
): Instance => ({
  plugin,
  name,
  runner: 'process',
  running,
  hash: '',
  status,
});

const ready = { _tag: 'Ready' } as const;
const failed = { _tag: 'Failed', why: 'Docker is not available' } as const;

const computer = (
  id: string,
  instances: ReadonlyArray<Instance>,
): Computer => ({
  id,
  name: id,
  version: '0.1.0',
  url: null,
  key: 'key',
  lastSeen: 0,
  outdated: false,
  trusted: [],
  instances,
});

const computersOf = (computers: ReadonlyArray<Computer>) => {
  const saved: Saved = {
    ...NOTHING_SAVED,
    account: 'acct-1',
    heard: true,
    computers,
    live: true,
  };
  return { data: { saved: { status: 'ready', value: saved } } } as never;
};

describe('the Computer rows', () => {
  it('only count Instances while every one is Ready', () => {
    const [row] = computerRowsOf(
      computersOf([
        computer('ada', [
          instance('todos', 'default', ready),
          instance('bot', 'default', ready),
        ]),
      ]),
    );
    expect(row).toMatchObject({
      counts: '2 Instances',
      failed: null,
      failure: null,
    });
  });

  it('say what differs, and the failure, once one is not Ready', () => {
    const [row] = computerRowsOf(
      computersOf([
        computer('mini', [
          instance('todos', 'default', ready),
          instance('todos', 'old', ready, false),
          instance('todos', 'work', failed),
        ]),
      ]),
    );
    expect(row).toMatchObject({
      counts: '1 ready · 1 stopped',
      failed: '1 failed',
      failure: 'todos/work failed: Docker is not available',
    });
  });

  it('keep at most three facts, dropping the ready count first', () => {
    const [row] = computerRowsOf(
      computersOf([
        computer('mini', [
          instance('todos', 'default', ready),
          instance('todos', 'old', ready, false),
          instance('todos', 'new', null),
          instance('todos', 'work', failed),
        ]),
      ]),
    );
    expect(row).toMatchObject({
      counts: '1 starting · 1 stopped',
      failed: '1 failed',
    });
  });
});
