import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shard } from './test-plan.mjs';

const names = [
  'apps/connect/cli',
  'apps/docs',
  'apps/hybrid',
  'devtools/monoverse',
  'new/workspace',
  'foundation/toolkits/auth-toolkit',
  'foundation/toolkits/std-toolkit',
];

test('every workspace lands in exactly one shard', () => {
  for (const count of [1, 2, 3, 4, 12]) {
    const shards = shard(names, count);
    assert.equal(shards.length, count);
    assert.deepEqual(shards.flat().sort(), [...names].sort());
  }
});

test('the slowest workspaces are spread across shards', () => {
  const shards = shard(names, 3);
  for (const slow of [
    'apps/connect/cli',
    'foundation/toolkits/std-toolkit',
    'foundation/toolkits/auth-toolkit',
  ])
    assert.equal(shards.filter((names) => names.includes(slow)).length, 1);
  assert.notDeepEqual(
    shards.findIndex((names) => names.includes('apps/connect/cli')),
    shards.findIndex((names) =>
      names.includes('foundation/toolkits/std-toolkit'),
    ),
  );
});

test('the same workspaces always make the same shards', () => {
  assert.deepEqual(shard(names, 4), shard([...names].reverse(), 4));
});
