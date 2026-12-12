import assert from 'node:assert/strict';
import { test } from 'node:test';
import { published } from './preview-plan.mjs';

const root = '/repo';

test('only public workspaces are published, not the root', () => {
  const list = [
    { path: '/repo' },
    { path: '/repo/foundation/toolkits/std-toolkit' },
    { path: '/repo/apps/code', private: true },
    { path: '/repo/devtools/monoverse', private: false },
  ];
  assert.deepEqual(published(root, list), [
    'devtools/monoverse',
    'foundation/toolkits/std-toolkit',
  ]);
});
