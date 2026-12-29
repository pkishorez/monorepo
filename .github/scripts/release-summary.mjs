import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { apps } from './pipeline.mjs';

const BREAKING = '**Breaking:** ';

const firstSentence = (text) => {
  const sentence = text.split(/\.(?:\s|$)/)[0];
  return sentence[0].toUpperCase() + sentence.slice(1);
};

const paragraphs = (body) =>
  body
    .replaceAll(/^```[\s\S]*?^```/gm, '')
    .split(/\n\s*\n|\n(?=- )/)
    .map((text) =>
      text
        .replace(/^\s*- /, '')
        .replaceAll(/\s+/g, ' ')
        .trim(),
    )
    .filter((text) => text !== '' && !/^(#|\*\*\w+\*\*$)/.test(text));

const changeIn = (text) => ({
  isBreaking: text.startsWith(BREAKING),
  text: firstSentence(text.replace(BREAKING, '')),
});

export function changesIn(changesets) {
  const changes = {};
  for (const changeset of changesets) {
    const [, head = '', body = ''] =
      /^---\n([\s\S]*?)\n?---\n([\s\S]*)$/.exec(changeset) ?? [];
    const found = paragraphs(body).map(changeIn);
    for (const [, name] of head.matchAll(/^['"]?([^'":\s]+)['"]?:/gm))
      changes[name] = [...(changes[name] ?? []), ...found];
  }
  return changes;
}

const isBreaking = ({ changes }) => changes.some((change) => change.isBreaking);

const isMajor = (before, after) =>
  Number(before.split('.')[0]) > 0 &&
  before.split('.')[0] !== after.split('.')[0];

const NEW_MAJOR = { isBreaking: true, text: 'A new major version' };

const withMajor = (part) =>
  isMajor(part.before, part.after) && !isBreaking(part)
    ? { ...part, changes: [NEW_MAJOR, ...part.changes] }
    : part;

const shortName = (name) => name.replace(/^@kestack\//, '');

const counted = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

const LISTED = 10;

const changesCell = (changes) => {
  if (changes.length === 0) return 'Only what it uses changed';
  const breaking = changes.filter((change) => change.isBreaking);
  const others = changes.filter((change) => !change.isBreaking);
  const title = [
    ...(breaking.length > 0
      ? [`<b>${counted(breaking.length, 'break')}</b>`]
      : []),
    ...(others.length > 0 ? [counted(others.length, 'change')] : []),
  ].join(', ');
  const listed = [
    ...breaking.map(({ text }) => `🔴 ${text}`),
    ...others.slice(0, LISTED).map(({ text }) => `• ${text}`),
    ...(others.length > LISTED
      ? [`and ${others.length - LISTED} more, in its changelog`]
      : []),
  ].join('<br>');
  return `<details><summary>${title}</summary><br>${listed}</details>`.replaceAll(
    '|',
    '\\|',
  );
};

const table = (parts) => [
  '| | Version | What changes |',
  '| :-- | :-- | :-- |',
  ...parts.map(
    ({ name, before, after, changes }) =>
      `| ${isBreaking({ changes }) ? '🔴 ' : ''}**${shortName(name)}** | ${before} → **${after}** | ${changesCell(changes)} |`,
  ),
  '',
];

const partsSection = (title, parts) => {
  if (parts.length === 0) return [];
  const breaking = parts.filter(isBreaking);
  const others = parts
    .filter((part) => !isBreaking(part))
    .toSorted(
      (a, b) => Number(b.changes.length > 0) - Number(a.changes.length > 0),
    );
  return [
    `### ${title}`,
    '',
    ...(breaking.length > 0 ? table(breaking) : []),
    ...(others.length > 0
      ? [
          '<details>',
          `<summary><b>${others.length}${breaking.length > 0 ? ' more' : ''}, nothing breaks</b></summary>`,
          '',
          ...table(others),
          '</details>',
          '',
        ]
      : []),
  ];
};

const warning = (breaking) =>
  breaking.length === 0
    ? ['> [!NOTE]', '> **Nothing breaks.**', '']
    : [
        '> [!CAUTION]',
        `> **${breaking.length} breaking ${breaking.length === 1 ? 'release' : 'releases'}:** ${breaking.map(({ name }) => shortName(name)).join(', ')}`,
        '',
      ];

const links = (urls) => [...urls.map((url) => `- ${url}`), ''];

const previewsSection = (urls) =>
  urls.length === 0
    ? []
    : [
        '### Previews',
        '',
        'Ready once **Preview** passes:',
        '',
        ...links(urls),
      ];

const websitesSection = (urls) => ['### Websites', '', ...links(urls)];

export function summary({ isPullRequest, websites, ...parts }) {
  const { contracts } = parts;
  const packages = parts.packages.map(withMajor);
  const onNpm = packages.filter((part) => !part.private);
  const inApps = packages.filter((part) => part.private);
  return [
    isPullRequest
      ? '## What this adds to the next release'
      : '## What goes to production',
    '',
    isPullRequest
      ? 'Merging this releases nothing yet.'
      : 'Merging this releases everything below.',
    '',
    ...warning([...contracts, ...onNpm, ...inApps].filter(isBreaking)),
    ...partsSection("Connect's contracts", contracts),
    ...(isPullRequest ? previewsSection(websites) : websitesSection(websites)),
    ...partsSection('npm packages', onNpm),
    ...partsSection('Not on npm', inApps),
  ].join('\n');
}

const run = (command, ...args) =>
  execFileSync(command, args, { encoding: 'utf8' }).trimEnd();

const without = (known, changes) =>
  changes.filter(
    (change) =>
      !known.some(
        ({ isBreaking, text }) =>
          isBreaking === change.isBreaking && text === change.text,
      ),
  );

const named = (verb, names = []) =>
  names.map((name) => ({ isBreaking: false, text: `${verb} \`${name}\`` }));

const changesSince = (live, [{ revision, changes }]) =>
  revision === live[0].revision
    ? []
    : [
        ...named('Deprecates', changes.deprecated),
        ...named('Adds', changes.added),
        ...named('Changes', changes.changed),
      ];

export function newContracts(base, here, production = {}) {
  return Object.entries(here).flatMap(([name, next]) => {
    const live = production[name];
    if (live === undefined) return [];
    const changes = without(
      base[name] === undefined ? [] : changesSince(live, base[name]),
      changesSince(live, next),
    );
    return changes.length === 0
      ? []
      : {
          name,
          before: live[0].revision,
          after: next[0].revision,
          changes,
        };
  });
}

const EMPTY = { changesets: [], contracts: {} };

function hasRef(ref) {
  try {
    execFileSync(
      'git',
      ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`],
      {
        stdio: 'ignore',
      },
    );
    return true;
  } catch {
    return false;
  }
}

const CONTRACTS = 'apps/connect/contracts/';

function readContracts(files, read) {
  const names = files.flatMap((path) => {
    const [, name] =
      /^src\/(.+)\/revisions\.json$/.exec(
        path.startsWith(CONTRACTS) ? path.slice(CONTRACTS.length) : '',
      ) ?? [];
    return name === undefined ? [] : [name];
  });
  return Object.fromEntries(
    names.map((name) => [
      name,
      JSON.parse(read(`${CONTRACTS}src/${name}/revisions.json`)),
    ]),
  );
}

function readCommit(commit) {
  const files = run('git', 'ls-tree', '-r', '--name-only', commit).split('\n');
  const read = (path) => run('git', 'show', `${commit}:${path}`);
  return {
    changesets: files
      .filter((file) => /^\.changeset\/(?!README)[^/]+\.md$/.test(file))
      .map(read),
    contracts: readContracts(files, read),
  };
}

function nextReleases(base) {
  const file = join(mkdtempSync(join(tmpdir(), 'release-')), 'status.json');
  run(
    'pnpm',
    'changeset',
    'status',
    `--output=${relative(process.cwd(), file)}`,
    ...(base === undefined ? [] : [`--since=${base}`]),
  );
  const { releases } = JSON.parse(readFileSync(file, 'utf8'));
  return releases.filter(({ type }) => type !== 'none');
}

const readUrl = (app, stage) =>
  execFileSync('.github/scripts/app-url.sh', [app], {
    encoding: 'utf8',
    env: { ...process.env, STAGE: stage },
  }).trim();

const productionUrls = () =>
  Object.keys(apps).map((app) => readUrl(app, 'prod'));

const previewUrls = () =>
  JSON.parse(process.env.DEPLOYS ?? '[]')
    .filter(({ stage }) => /^pr\d+$/.test(stage))
    .map(({ app, stage }) => readUrl(app, stage));

function collect(base) {
  const before = base === undefined ? EMPTY : readCommit(base);
  const here = readCommit('HEAD');
  const tag = 'connect-prod';
  const production = hasRef(tag) ? readCommit(tag).contracts : {};
  const known = changesIn(before.changesets);
  const changes = changesIn(here.changesets);
  const privates = JSON.parse(
    run('pnpm', 'list', '-r', '--depth', '-1', '--json'),
  )
    .filter((workspace) => workspace.private)
    .map(({ name }) => name);
  return {
    isPullRequest: base !== undefined,
    contracts: newContracts(before.contracts, here.contracts, production),
    packages: nextReleases(base).map(({ name, oldVersion, newVersion }) => ({
      name,
      private: privates.includes(name),
      before: oldVersion,
      after: newVersion,
      changes: without(known[name] ?? [], changes[name] ?? []),
    })),
    websites: base === undefined ? productionUrls() : previewUrls(),
  };
}

if (import.meta.main) console.log(summary(collect(process.argv[2])));
