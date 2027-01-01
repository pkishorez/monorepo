import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOutdated, shard } from './test-plan.mjs';

const names = [
  'devtools/devtools',
  'apps/docs',
  'apps/hybrid',
  'devtools/monoverse',
  'new/workspace',
  'foundation/toolkits/auth-toolkit',
  'foundation/toolkits/std-toolkit',
];

const namesIn = (runs) => runs.map(({ name }) => name);

test('every workspace lands in exactly one shard', () => {
  for (const count of [1, 2, 3, 4, 12]) {
    const shards = shard(names, count);
    assert.equal(shards.length, count);
    assert.deepEqual(namesIn(shards.flat()).sort(), [...names].sort());
  }
});

test('the slowest workspaces are spread across shards', () => {
  const shards = shard(names, 3);
  for (const slow of [
    'devtools/devtools',
    'foundation/toolkits/std-toolkit',
    'foundation/toolkits/auth-toolkit',
  ])
    assert.equal(
      shards.filter((runs) => namesIn(runs).includes(slow)).length,
      1,
    );
  assert.notDeepEqual(
    shards.findIndex((runs) => namesIn(runs).includes('devtools/devtools')),
    shards.findIndex((runs) =>
      namesIn(runs).includes('foundation/toolkits/std-toolkit'),
    ),
  );
});

test('the same workspaces always make the same shards', () => {
  assert.deepEqual(shard(names, 4), shard([...names].reverse(), 4));
});

test('a workspace in two parts runs each of its tests once, in two shards', () => {
  const split = 'apps/connect/connect/ui';
  const shards = shard([...names, split], 4);
  const parts = shards.flatMap((runs) =>
    runs.filter(({ name }) => name === split),
  );
  assert.equal(parts.length, 2);
  assert.equal(
    shards.filter((runs) => namesIn(runs).includes(split)).length,
    2,
  );
  for (const test of [
    'talks, on a phone',
    'talks, on a desktop',
    'opens by itself',
    'says on a phone that it is slow',
  ])
    assert.equal(
      parts.filter(({ only }) => new RegExp(only).test(test)).length,
      1,
      test,
    );
});

test('only a run far slower than planned is outdated', () => {
  assert.equal(isOutdated({ seconds: 18 }, 293), true);
  assert.equal(isOutdated({ seconds: 2 }, 12), false);
  assert.equal(isOutdated({ seconds: 140 }, 200), false);
});
