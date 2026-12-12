import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsChecks } from './checks-scope.mjs';

test('only changesets and changelogs need no checks', () => {
  assert.equal(
    needsChecks(['.changeset/kabuki.md', 'foundation/kabuki/CHANGELOG.md']),
    false,
  );
});

test('anything else beside them is checked, a package.json too', () => {
  assert.equal(
    needsChecks(['.changeset/a.md', 'packages/a/package.json']),
    true,
  );
  assert.equal(needsChecks(['docs/CHANGELOG.md.ts']), true);
  assert.equal(needsChecks(['README.md']), true);
});
