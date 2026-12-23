import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { apps, DEPLOYS_PAUSED } from './pipeline.mjs';

const BREAKING = /^(?:- )?\*\*Breaking:\*\* (.+)$/gm;

const firstSentence = (text) => {
  const sentence = text.split(/\.(?:\s|$)/)[0];
  return sentence[0].toUpperCase() + sentence.slice(1);
};

export function breaksIn(changesets) {
  const breaks = {};
  for (const changeset of changesets) {
    const [, head = '', body = ''] =
      /^---\n([\s\S]*?)\n?---\n([\s\S]*)$/.exec(changeset) ?? [];
    const texts = [...body.matchAll(BREAKING)].map(([, text]) =>
      firstSentence(text),
    );
    for (const [, name] of head.matchAll(/^['"]?([^'":\s]+)['"]?:/gm))
      breaks[name] = [...(breaks[name] ?? []), ...texts];
  }
  return breaks;
}

const isMajor = (before, after) =>
  Number(before.split('.')[0]) > 0 &&
  before.split('.')[0] !== after.split('.')[0];

const breaksOf = ({ before, after, breaks }) =>
  breaks.length === 0 && isMajor(before, after)
    ? ['A new major version']
    : breaks;

const isBreaking = (part) => breaksOf(part).length > 0;

const shortName = (name) => name.replace(/^@kestack\//, '');

const cell = (texts) =>
  (texts.length === 1 ? texts : texts.map((text) => `• ${text}`))
    .join('<br>')
    .replaceAll('|', '\\|');

const breaksTable = (parts) => [
  '| | Version | What breaks |',
  '| --- | --- | --- |',
  ...parts.map(
    (part) =>
      `| 🔴 **${shortName(part.name)}** | ${part.before} → **${part.after}** | ${cell(breaksOf(part))} |`,
  ),
  '',
];

const versionsList = (parts) =>
  parts.map(({ name, after }) => `${shortName(name)} ${after}`).join(', ');

const partsSection = (title, parts) => {
  if (parts.length === 0) return [];
  const breaking = parts.filter(isBreaking);
  const others = parts.filter((part) => !isBreaking(part));
  return [
    `## ${title}`,
    '',
    ...(breaking.length > 0 ? breaksTable(breaking) : []),
    ...(others.length > 0
      ? [
          '<details>',
          `<summary><b>${others.length}${breaking.length > 0 ? ' more' : ''}, nothing breaks</b></summary>`,
          '',
          versionsList(others),
          '',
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

export function summary({ isPullRequest, contracts, packages, websites }) {
  const onNpm = packages.filter((part) => !part.private);
  const inApps = packages.filter((part) => part.private);
  return [
    isPullRequest
      ? '**What this adds to the next release.** Merging it releases nothing yet.'
      : 'Merging this releases everything below.',
    '',
    ...warning([...contracts, ...onNpm, ...inApps].filter(isBreaking)),
    ...partsSection("Connect's contracts", contracts),
    '## Websites',
    '',
    ...(websites === null
      ? ['Paused: no website is deployed.']
      : websites.length === 0
        ? ['None.']
        : websites.map((url) => `- ${url}`)),
    '',
    ...partsSection('npm packages', onNpm),
    ...partsSection('Not on npm', inApps),
  ].join('\n');
}

const run = (command, ...args) =>
  execFileSync(command, args, { encoding: 'utf8' }).trimEnd();

const without = (known, texts) => texts.filter((text) => !known.includes(text));

export function newContracts(base, here) {
  return Object.entries(here).flatMap(([name, [next, live]]) => {
    if (next.date !== null || live === undefined) return [];
    const known = base[name]?.find(({ date }) => date === null);
    if (JSON.stringify(known) === JSON.stringify(next)) return [];
    return {
      name,
      before: live.version,
      after: next.version,
      breaks: without(known?.breaks ?? [], next.breaks),
    };
  });
}

const EMPTY = { changesets: [], contracts: {} };

function readCommit(commit) {
  const files = run('git', 'ls-tree', '-r', '--name-only', commit).split('\n');
  const read = (path) => run('git', 'show', `${commit}:${path}`);
  return {
    changesets: files
      .filter((file) => /^\.changeset\/(?!README)[^/]+\.md$/.test(file))
      .map(read),
    contracts: Object.fromEntries(
      files.flatMap((path) => {
        const [, name] =
          /^apps\/connect\/contracts\/src\/(.+)\/versions\.json$/.exec(path) ??
          [];
        return name === undefined ? [] : [[name, JSON.parse(read(path))]];
      }),
    ),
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

function collect(base) {
  const before = base === undefined ? EMPTY : readCommit(base);
  const here = readCommit('HEAD');
  const knownBreaks = breaksIn(before.changesets);
  const breaks = breaksIn(here.changesets);
  const privates = JSON.parse(
    run('pnpm', 'list', '-r', '--depth', '-1', '--json'),
  )
    .filter((workspace) => workspace.private)
    .map(({ name }) => name);
  const affected =
    base === undefined
      ? Object.keys(apps)
      : JSON.parse(process.env.DEPLOYS ?? '[]').map(({ app }) => app);
  return {
    isPullRequest: base !== undefined,
    contracts: newContracts(before.contracts, here.contracts),
    packages: nextReleases(base).map(({ name, oldVersion, newVersion }) => ({
      name,
      private: privates.includes(name),
      before: oldVersion,
      after: newVersion,
      breaks: without(knownBreaks[name] ?? [], breaks[name] ?? []),
    })),
    websites: DEPLOYS_PAUSED
      ? null
      : affected.map((app) =>
          execFileSync('.github/scripts/app-url.sh', [app], {
            encoding: 'utf8',
            env: { ...process.env, STAGE: 'prod' },
          }).trim(),
        ),
  };
}

if (import.meta.main) console.log(summary(collect(process.argv[2])));
