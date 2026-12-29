import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanPreviews, previewsIn } from './clean-previews.mjs';

const listing = [
  'Docs/pr12/Site',
  'Docs/pr12/output',
  'Docs/staging/Site',
  'KishoreAuth/staging/AuthSecret',
  'Gone/pr9/Worker',
  'ConnectCloud/pr12/Worker',
  'Docs/prod/Site',
  'Docs/pr0/Site',
  'Docs/preview/pr12',
  'Docs/pr12x/Site',
  '',
].join('\n');

test('finds each preview once, of any app, and never staging or production', () => {
  assert.deepEqual(previewsIn(listing), [
    { stack: 'Docs', stage: 'pr12' },
    { stack: 'Gone', stage: 'pr9' },
    { stack: 'ConnectCloud', stage: 'pr12' },
  ]);
  assert.deepEqual(previewsIn(''), []);
});

test('destroys only what GitHub says is closed, and goes on after a failure', () => {
  const destroyed = [];
  const clean = (stateOf, destroy = () => {}) =>
    cleanPreviews({
      listing,
      stateOf,
      destroy: (preview) => {
        destroyed.push(preview.stack);
        destroy(preview);
      },
    }).map(({ result }) => result);

  assert.deepEqual(
    clean((pr) => (pr === '9' ? 'closed' : 'open')),
    ['kept', 'destroyed', 'kept'],
  );
  assert.deepEqual(destroyed.splice(0), ['Gone']);

  assert.deepEqual(
    clean((pr) => {
      if (pr === '9') throw new Error('Not Found');
      return '';
    }),
    ['failed', 'failed', 'failed'],
  );
  assert.deepEqual(destroyed.splice(0), []);

  assert.deepEqual(
    clean(
      () => 'closed',
      ({ stack }) => {
        if (stack === 'Docs') throw new Error('Cloudflare is down');
      },
    ),
    ['failed', 'destroyed', 'destroyed'],
  );
});
