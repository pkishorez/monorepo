import { describe, expect, it } from 'vitest';
import {
  heldLine,
  homeOf,
  keyOf,
  listedOf,
  pluginKeys,
  releaseKeys,
  runnerFor,
} from '../children/actor-plugins/logic/shared/index.js';
import { inputOf, plugin } from './fixtures/world.js';

const release = (version: string) => ({
  release: {
    version,
    folder: `/cache/packages/code/${version}`,
    title: 'Code',
    reach: null,
    minCli: '0.0.0',
    tables: null,
  },
  fresh: false,
});

describe('the Plugins Cloud lists', () => {
  it('keeps only those turned on, by name', () => {
    expect(
      Object.keys(
        listedOf([plugin('code', 'a'), plugin('notes', 'b', { on: false })]),
      ),
    ).toEqual(['code']);
  });

  it('keys a Plugin by its Release and restarts, and runs one only once a Release is taken and it is running', () => {
    expect(keyOf('code', '0.0.4', 2)).toBe('code@0.0.4#2');
    const runs = listedOf([
      plugin('code', 'a'),
      plugin('notes', 'b', { running: false }),
      plugin('todos', 'c'),
    ]);
    expect(
      pluginKeys({
        runs,
        taken: { code: release('a'), notes: release('b') },
        restarts: { code: 1 },
      }),
    ).toEqual(['code@a#1']);
  });

  it('checks the Releases of each running Plugin, keyed by its source', () => {
    const runs = listedOf([
      plugin('code', 'a'),
      plugin('notes', 'b', { running: false }),
    ]);
    expect(
      releaseKeys({ runs, restarts: { code: 2 }, updatesAsked: 1 }),
    ).toEqual(['code 2 1 {"_tag":"Folder","path":"/src/code@a"}']);
  });

  it('runs a Plugin where the User picked, or in Docker when that is all it allows, and never outside Docker against the pick', () => {
    expect(runnerFor('docker', undefined)).toBe('docker');
    expect(runnerFor('process', ['process', 'docker'])).toBe('process');
    expect(runnerFor('process', ['docker'])).toBe('docker');
    expect(runnerFor('docker', ['process'])).toBeNull();
  });

  it('gives each Plugin its own folder in the Computer’s, for its data and its log', () => {
    expect(homeOf({ home: inputOf().settings.home }, 'code')).toEqual({
      folder: '/share/kestack/connect/main/plugins/code',
      data: '/share/kestack/connect/main/plugins/code/data',
      log: '/share/kestack/connect/main/plugins/code/plugin.log',
    });
  });

  it('says why a Release is not taken, and how to take it anyway', () => {
    expect(
      heldLine('todos', '0.0.4', ['table todos: a field is removed (title)']),
    ).toBe(
      "0.0.4 not taken: it can't read the data todos keeps here (table todos: a field is removed (title)); run ke-connect update todos --force to take it and set that data aside",
    );
  });
});
