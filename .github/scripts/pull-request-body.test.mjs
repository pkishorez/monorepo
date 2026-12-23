import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyWithSummary } from './pull-request-body.mjs';

test('the summary goes below what the author wrote', () => {
  const body = bodyWithSummary('Mine.', 'Nothing breaks.');
  assert.ok(body.indexOf('Mine.') < body.indexOf('Nothing breaks.'));
  assert.match(bodyWithSummary('', 'Nothing breaks.'), /Nothing breaks\./);
});

test('a newer summary replaces the older one and keeps the rest', () => {
  const once = bodyWithSummary('Mine.', 'Old.');
  const twice = bodyWithSummary(once, 'New.');
  assert.equal(twice, bodyWithSummary('Mine.', 'New.'));
});
