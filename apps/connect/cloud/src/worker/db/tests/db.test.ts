import { Schema } from 'effect';
import { expect, it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import {
  ConnectionRecord,
  cloudTable,
  OwnPluginRecord,
  PluginRecord,
  TokenRecord,
} from '../index.js';

it('keeps the cloud table safe to ship', async () => {
  await expectTableShippable(cloudTable, './table.snapshot.json');
});

it('reads a Connection at every version it could have been stored at', async () => {
  await expectUpgradable(ConnectionRecord);
});

it("reads one of a User's old uploaded Plugins at every version it could have been stored at", async () => {
  await expectUpgradable(OwnPluginRecord);
});

it("reads an entry of a User's Plugin list at every version it could have been stored at", async () => {
  await expectUpgradable(PluginRecord);
});

it('reads an MCP token at every version it could have been stored at', async () => {
  await expectUpgradable(TokenRecord);
});

it('keeps only each default Instance when a v7 Connection is read', () => {
  const read = Schema.decodeUnknownSync(ConnectionRecord.schema)({
    _v: 'v7',
    id: 'c1',
    name: 'Ada',
    version: '0.0.6',
    url: null,
    key: 'k',
    userId: 'u1',
    lastSeen: 1,
    signInId: null,
    removedAt: null,
    displayName: null,
    statuses: {
      todos: { default: { _tag: 'Ready' }, work: { _tag: 'Preparing' } },
      notes: { work: { _tag: 'Preparing' } },
    },
    instances: [
      { plugin: 'todos', name: 'default', runner: 'docker', running: false },
      { plugin: 'todos', name: 'work', runner: 'process', running: true },
      { plugin: 'notes', name: 'work', runner: 'process', running: true },
    ],
    deletedDefaults: ['bot'],
  });
  expect(read).toMatchObject({
    reported: {
      todos: {
        version: '',
        title: 'todos',
        status: { _tag: 'Ready' },
        update: null,
      },
    },
    plugins: [{ plugin: 'todos', runner: 'docker', running: false }],
    turnedOff: ['bot'],
    kind: null,
  });
  expect(read).not.toHaveProperty('instances');
  expect(read).not.toHaveProperty('deletedDefaults');
});

it('keeps what a v9 Connection reported of each Plugin, its title as its name, when it is read', () => {
  const read = Schema.decodeUnknownSync(ConnectionRecord.schema)({
    _v: 'v9',
    id: 'c1',
    name: 'Ada',
    version: '0.0.9',
    url: null,
    key: 'k',
    userId: 'u1',
    lastSeen: 1,
    signInId: null,
    removedAt: null,
    displayName: null,
    statuses: { todos: { _tag: 'Ready' }, notes: { _tag: 'Preparing' } },
    versions: { todos: '1.2.0' },
    plugins: [],
    turnedOff: [],
  });
  expect(read.kind).toBeNull();
  expect(read.reported).toEqual({
    todos: {
      version: '1.2.0',
      title: 'todos',
      status: { _tag: 'Ready' },
      update: null,
    },
    notes: {
      version: '',
      title: 'notes',
      status: { _tag: 'Preparing' },
      update: null,
    },
  });
  expect(read).not.toHaveProperty('statuses');
  expect(read).not.toHaveProperty('versions');
});
