import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV = fileURLToPath(new URL('../../.dev/', import.meta.url));
const WORKFLOW = 'deploy-connect.yml';
const WAIT_EVERY = 15_000;
const WAIT_AT_MOST = 20 * 60_000;

const args = process.argv.slice(2);
const wait = args.includes('--wait');
const extra = args.find((arg) => !arg.startsWith('--'));
if (extra !== undefined && !/^[a-z0-9][a-z0-9-]*$/.test(extra)) {
  console.error(
    `connect dev:pr: a Computer's name is lowercase letters, digits and dashes, not '${extra}'.`,
  );
  process.exit(1);
}

const say = (line: string) => console.log(`connect dev:pr: ${line}`);

function stop(line: string): never {
  console.error(`connect dev:pr: ${line}`);
  process.exit(1);
}

const run = (command: string, args: ReadonlyArray<string>) => {
  try {
    return execFileSync(command, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch {
    return null;
  }
};

const git = (...args: ReadonlyArray<string>) => run('git', args);

interface PullRequest {
  readonly number: number;
  readonly state: string;
  readonly headRefOid: string;
  readonly url: string;
}

const pullRequest = (which?: string): PullRequest | null => {
  const out = run('gh', [
    'pr',
    'view',
    ...(which === undefined ? [] : [which]),
    '--json',
    'number,state,headRefOid,url',
  ]);
  return out === null ? null : (JSON.parse(out) as PullRequest);
};

const short = (sha: string) => sha.slice(0, 7);

const branch = git('rev-parse', '--abbrev-ref', 'HEAD') ?? 'HEAD';
const pr = pullRequest();
if (pr === null)
  stop(
    `the branch ${branch} has no pull request. Push it and open one, then run this again.`,
  );
if (pr.state !== 'OPEN')
  stop(
    `pull request #${pr.number} is ${pr.state.toLowerCase()}, so its preview is gone.`,
  );

const head = git('rev-parse', 'HEAD') ?? stop('git rev-parse HEAD failed');
if (head !== pr.headRefOid) {
  const known = git('cat-file', '-e', `${pr.headRefOid}^{commit}`) !== null;
  const isAncestor = (a: string, b: string) =>
    git('merge-base', '--is-ancestor', a, b) !== null;
  stop(
    !known || isAncestor(head, pr.headRefOid)
      ? `#${pr.number} is at ${short(pr.headRefOid)}, ahead of this branch's ${short(head)}. Pull it, then run this again.`
      : isAncestor(pr.headRefOid, head)
        ? `this branch is at ${short(head)}, ahead of #${pr.number}'s ${short(pr.headRefOid)}. Push it, wait for its preview, then run this again.`
        : `this branch, at ${short(head)}, and #${pr.number}, at ${short(pr.headRefOid)}, have gone apart. Bring them together, then run this again.`,
  );
}
if ((git('status', '--porcelain') ?? '') !== '')
  say(
    'this branch has changes not committed: ke-connect runs with them, the preview runs without.',
  );

const cloud = `https://pr${pr.number}-connect.kishore.app`;

const previewCommit = async (): Promise<string | null> => {
  try {
    const response = await fetch(`${cloud}/rpc/version`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const { commit } = (await response.json()) as { commit?: unknown };
    return typeof commit === 'string' ? commit : null;
  } catch {
    return null;
  }
};

const latestRun = () => {
  const out = run('gh', [
    'run',
    'list',
    '--workflow',
    WORKFLOW,
    '--branch',
    branch,
    '--limit',
    '1',
    '--json',
    'url,status,conclusion,headSha',
  ]);
  const [last] =
    out === null
      ? []
      : (JSON.parse(out) as ReadonlyArray<{
          readonly url: string;
          readonly status: string;
          readonly conclusion: string;
          readonly headSha: string;
        }>);
  return last;
};

const whyNotReady = (commit: string | null) => {
  const last = latestRun();
  const where =
    last === undefined
      ? `No ${WORKFLOW} run found for ${branch}.`
      : last.status === 'completed'
        ? `The last deploy, of ${short(last.headSha)}, ended ${last.conclusion}: ${last.url}`
        : `The deploy of ${short(last.headSha)} is ${last.status.replace('_', ' ')}: ${last.url}`;
  const what =
    commit === null
      ? `${cloud} does not answer yet.`
      : `${cloud} runs ${short(commit)}, not ${short(head)}.`;
  return `${what} ${where}`;
};

const started = Date.now();
let commit = await previewCommit();
while (commit !== head) {
  if (!wait) stop(`${whyNotReady(commit)}\nRun with --wait to wait for it.`);
  if (Date.now() - started > WAIT_AT_MOST)
    stop(`gave up waiting. ${whyNotReady(commit)}`);
  say(`waiting: ${whyNotReady(commit)}`);
  await new Promise((resolve) => setTimeout(resolve, WAIT_EVERY));
  commit = await previewCommit();
}

if (existsSync(DEV))
  for (const folder of readdirSync(DEV)) {
    const number = /^pr(\d+)$/.exec(folder)?.[1];
    if (number === undefined || Number(number) === pr.number) continue;
    const other = pullRequest(number);
    if (other !== null && other.state !== 'OPEN') {
      rmSync(join(DEV, folder), { recursive: true, force: true });
      say(`removed .dev/${folder}: #${number} is ${other.state.toLowerCase()}`);
    }
  }

const home = `pr${pr.number}`;
const name = extra === undefined ? home : `${home}-${extra}`;
say(`#${pr.number} and its preview are both at ${short(head)}.`);
say(
  `running the Computer ${name}; \`pnpm dev:pr <name>\` runs another beside it.`,
);
say(`open ${cloud} on any device, your phone too, to reach this Computer.`);

const fromPreview: NodeJS.ProcessEnv = {
  ...process.env,
  TSX_TSCONFIG_PATH: fileURLToPath(
    new URL('../../../../tsconfig.json', import.meta.url),
  ),
  NODE_OPTIONS: '--conditions=@kestack/source --import=tsx',
  KE_CONNECT_DEV_HOME: join(DEV, home),
};
delete fromPreview['KE_PLUGIN_SOURCES'];
delete fromPreview['KE_CONNECT_CLOUD'];

const child = spawn(
  'pnpm',
  [
    '--filter',
    '@kestack/connect',
    'exec',
    'tsx',
    'src/dev-real.ts',
    'serve',
    name,
    '--cloud',
    cloud,
  ],
  { stdio: 'inherit', env: fromPreview },
);
const forward = (signal: NodeJS.Signals) => () => child.kill(signal);
process.on('SIGINT', forward('SIGINT'));
process.on('SIGTERM', forward('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 1));
