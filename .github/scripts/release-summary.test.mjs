import assert from 'node:assert/strict';
import { test } from 'node:test';
import { breaksIn, newContracts, summary } from './release-summary.mjs';

const kabuki = {
  name: '@kestack/kabuki',
  private: false,
  before: '0.0.7',
  after: '0.0.8',
  breaks: ['Stories are now Scenes'],
};
const quiet = { ...kabuki, name: '@kestack/rpc-toolkit', breaks: [] };
const nothing = {
  isPullRequest: false,
  contracts: [],
  packages: [],
  websites: [],
};

test('a break is the first sentence of each line marked **Breaking:**', () => {
  const changeset = [
    '---',
    "'@kestack/a': patch",
    "'@kestack/b': patch",
    '---',
    '',
    '**Breaking:** the `x.y` option is gone. Use `z`.',
    '',
    '- **Breaking:** Trays are gone.',
    '- Nothing here is Breaking: this line is not marked.',
  ].join('\n');
  const breaks = ['The `x.y` option is gone', 'Trays are gone'];
  assert.deepEqual(breaksIn([changeset, "---\n'c': patch\n---\n\nA fix.\n"]), {
    '@kestack/a': breaks,
    '@kestack/b': breaks,
    c: [],
  });
  assert.deepEqual(breaksIn(['---\n---\n']), {});
});

test('breaking releases come first, in a red box and a table', () => {
  const text = summary({ ...nothing, packages: [kabuki, quiet] });
  assert.match(text, /> \[!CAUTION\]\n> \*\*1 breaking release:\*\* kabuki\n/);
  assert.match(
    text,
    /\| 🔴 \*\*kabuki\*\* \| 0\.0\.7 → \*\*0\.0\.8\*\* \| Stories are now Scenes \|/,
  );
  assert.match(text, /<b>1 more, nothing breaks<\/b>/);
  assert.match(text, /rpc-toolkit 0\.0\.8/);
});

test('without a break there is no red box and no table', () => {
  const text = summary({ ...nothing, packages: [quiet] });
  assert.match(text, /\*\*Nothing breaks\.\*\*/);
  assert.doesNotMatch(text, /CAUTION|What breaks/);
});

test('a new major breaks, though its changeset does not say so', () => {
  const plugin = {
    ...quiet,
    name: '@kestack/plugin-haptics',
    private: true,
    before: '1.4.0',
    after: '2.0.0',
  };
  const text = summary({ ...nothing, packages: [plugin] });
  assert.match(text, /## Not on npm/);
  assert.match(text, /plugin-haptics\*\* .* A new major version/);
});

test('a broken contract is a breaking release', () => {
  const contract = {
    name: 'cloud/for-launcher',
    before: '1.0',
    after: '2.0',
    breaks: ['Join: the call was removed'],
  };
  const text = summary({ ...nothing, contracts: [contract] });
  assert.match(text, /1 breaking release:\*\* cloud\/for-launcher/);
  assert.match(text, /Join: the call was removed/);
});

test('websites are listed, or said to be paused', () => {
  assert.match(
    summary({ ...nothing, websites: null }),
    /Paused: no website is deployed/,
  );
  assert.match(summary(nothing), /## Websites\n\nNone\./);
  assert.match(
    summary({ ...nothing, websites: ['https://docs.kishore.app'] }),
    /- https:\/\/docs\.kishore\.app/,
  );
});

test('a pull request says it releases nothing yet', () => {
  assert.match(summary(nothing), /^Merging this releases everything below/);
  assert.match(
    summary({ ...nothing, isPullRequest: true }),
    /Merging it releases nothing yet/,
  );
});

test('a contract counts when it has a version that is not live', () => {
  const live = { version: '1.0', date: '2027-01-03', breaks: [] };
  const next = { version: '2.0', date: null, breaks: ['Join: removed'] };
  const more = { ...next, breaks: ['Join: removed', 'Hello: removed'] };
  const found = { name: 'a', before: '1.0', after: '2.0' };
  assert.deepEqual(newContracts({}, { a: [next, live], b: [live] }), [
    { ...found, breaks: next.breaks },
  ]);
  assert.deepEqual(newContracts({ a: [next, live] }, { a: [next, live] }), []);
  assert.deepEqual(newContracts({ a: [next, live] }, { a: [more, live] }), [
    { ...found, breaks: ['Hello: removed'] },
  ]);
  assert.deepEqual(newContracts({}, { a: [{ ...live, date: null }] }), []);
});
