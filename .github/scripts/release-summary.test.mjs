import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changesIn, newContracts, summary } from './release-summary.mjs';

const kabuki = {
  name: '@kestack/kabuki',
  private: false,
  before: '0.0.7',
  after: '0.0.8',
  changes: [
    { isBreaking: true, text: 'Stories are now Scenes' },
    { isBreaking: false, text: 'Faster' },
  ],
};
const quiet = { ...kabuki, name: '@kestack/rpc-toolkit', changes: [] };
const nothing = {
  isPullRequest: false,
  contracts: [],
  packages: [],
  websites: [],
};

test('each paragraph and bullet of a changeset is one change, in one sentence', () => {
  const changeset = [
    '---',
    "'@kestack/a': patch",
    "'@kestack/b': patch",
    '---',
    '',
    '**Minor**',
    '',
    '**Breaking:** the `x.y` option is gone. Use `z`.',
    '',
    '- A list',
    '  scrolls. It did not.',
    '- **Breaking:** Trays are gone.',
    '',
    '```ts',
    'const code = 1;',
    '```',
  ].join('\n');
  const changes = [
    { isBreaking: true, text: 'The `x.y` option is gone' },
    { isBreaking: false, text: 'A list scrolls' },
    { isBreaking: true, text: 'Trays are gone' },
  ];
  assert.deepEqual(changesIn([changeset, "---\n'c': patch\n---\n\n"]), {
    '@kestack/a': changes,
    '@kestack/b': changes,
    c: [],
  });
  assert.deepEqual(changesIn(['---\n---\n']), {});
});

test('breaking releases come first, each with its changes to open', () => {
  const text = summary({ ...nothing, packages: [quiet, kabuki] });
  assert.match(text, /> \[!CAUTION\]\n> \*\*1 breaking release:\*\* kabuki\n/);
  assert.match(
    text,
    /\| 🔴 \*\*kabuki\*\* \| 0\.0\.7 → \*\*0\.0\.8\*\* \| <details><summary><b>1 break<\/b>, 1 change<\/summary><br>🔴 Stories are now Scenes<br>• Faster<\/details> \|/,
  );
  assert.ok(text.indexOf('kabuki**') < text.indexOf('rpc-toolkit**'));
});

test('a package lists ten changes at most, and every break', () => {
  const many = (isBreaking) =>
    Array.from({ length: 12 }, (_, n) => ({ isBreaking, text: `${n}` }));
  const changes = [...many(false), ...many(true)];
  const text = summary({ ...nothing, packages: [{ ...kabuki, changes }] });
  assert.equal(text.match(/• /g).length, 10);
  assert.match(text, /<br>and 2 more, in its changelog</);
  assert.equal(text.match(/<br>🔴 /g).length, 12);
});

test('what does not break is folded, in a table too', () => {
  const text = summary({ ...nothing, packages: [quiet] });
  assert.match(text, /\*\*Nothing breaks\.\*\*/);
  assert.doesNotMatch(text, /CAUTION|🔴/);
  assert.match(
    text,
    /<summary><b>1, nothing breaks<\/b><\/summary>\n\n\| \| Version \| What changes \|/,
  );
  assert.match(
    text,
    /\| \*\*rpc-toolkit\*\* .* \| Only what it uses changed \|/,
  );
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
  assert.match(text, /### Not on npm/);
  assert.match(text, /plugin-haptics\*\* .* A new major version/);
});

const contractAt = (...revisions) =>
  revisions.map(([revision, changes]) => ({ revision, changes }));

const started = [1, { added: ['Report'] }];

test('a contract says what it adds and deprecates, and never breaks', () => {
  const next = contractAt(
    [2, { added: ['ReportCrash'], deprecated: ['Report'] }],
    started,
  );
  const contracts = newContracts({}, { a: next }, { a: contractAt(started) });
  assert.deepEqual(contracts, [
    {
      name: 'a',
      before: 1,
      after: 2,
      changes: [
        { isBreaking: false, text: 'Deprecates `Report`' },
        { isBreaking: false, text: 'Adds `ReportCrash`' },
      ],
    },
  ]);
  assert.match(summary({ ...nothing, contracts }), /Nothing breaks/);
});

test('a release lists its websites', () => {
  assert.match(
    summary({ ...nothing, websites: ['https://docs.kishore.app'] }),
    /### Websites\n\n- https:\/\/docs\.kishore\.app/,
  );
});

test('a pull request links its previews, when it has any', () => {
  const previews = (websites) =>
    summary({ ...nothing, isPullRequest: true, websites });
  assert.match(
    previews(['https://pr1-docs.kestack.dev']),
    /### Previews[^#]*- https:\/\/pr1-docs\.kestack\.dev/,
  );
  assert.doesNotMatch(previews([]), /Previews|Websites/);
});

test('a pull request says it releases nothing yet', () => {
  assert.match(summary(nothing), /Merging this releases everything below/);
  assert.match(
    summary({ ...nothing, isPullRequest: true }),
    /Merging this releases nothing yet/,
  );
});

test('a pull request says only what it adds to a contract', () => {
  const production = { a: contractAt(started), b: contractAt(started) };
  const added = (...names) => contractAt([2, { added: names }], started);
  const found = (...names) => [
    {
      name: 'a',
      before: 1,
      after: 2,
      changes: names.map((name) => ({
        isBreaking: false,
        text: `Adds \`${name}\``,
      })),
    },
  ];
  const compare = (base, here, live = production) =>
    newContracts(base, here, live);
  assert.deepEqual(
    compare({}, { ...production, a: added('Notify') }),
    found('Notify'),
  );
  assert.deepEqual(compare({ a: added('Notify') }, { a: added('Notify') }), []);
  assert.deepEqual(
    compare({ a: added('Notify') }, { a: added('Notify', 'Hello') }),
    found('Hello'),
  );
  assert.deepEqual(compare({}, production, {}), []);
});
