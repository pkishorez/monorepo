import { createHash } from 'node:crypto';
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { Schema } from 'effect';
import {
  CLI_LATEST_PATH,
  CliLatest,
  brokenContracts as fromContract,
} from '@kestack/connect-cloud-contract/update';
import {
  brokenContracts,
  isLatest,
  LATEST_PATH,
  launch,
} from '../launcher/index.mjs';
import { pack } from '../services/releases/real/tar.js';
import { cleanUp, folder } from './fixtures/folders.js';

const GENERATIONS = { heartbeat: 1, agents: 1, chats: 1 };

interface Fake {
  readonly name: string;
  readonly code: number;
  readonly ready: boolean;
  readonly contracts?: Readonly<Record<string, number>>;
  readonly files?: Readonly<Record<string, unknown>>;
  readonly dependencies?: Readonly<Record<string, string>>;
}

const DEPENDENCY = {
  dependencies: { dep: 'file:dep' },
  files: {
    'dep/package.json': { name: 'dep', version: '1.0.0', main: 'index.js' },
    'dep/index.js': 'module.exports = "dep";\n',
    'package-lock.json': {
      name: 'runtime',
      lockfileVersion: 3,
      requires: true,
      packages: {
        '': { name: 'runtime', dependencies: { dep: 'file:dep' } },
        dep: { version: '1.0.0' },
        'node_modules/dep': { resolved: 'dep', link: true },
      },
    },
  },
};

const encoded = (content: unknown) =>
  new TextEncoder().encode(
    typeof content === 'string' ? content : JSON.stringify(content),
  );

const runtimeOf = ({
  name,
  code,
  ready,
  contracts = GENERATIONS,
  files = {},
  dependencies,
}: Fake) => {
  const script = [
    "import { appendFileSync } from 'node:fs';",
    `appendFileSync(process.env.LOG, ${JSON.stringify(name)} + ' ' + process.argv.slice(2).join(' ') + ' ' + process.env.KE_CONNECT_NAME + '\\n');`,
    ready
      ? `process.send('ke-connect:ready', () => { process.disconnect(); process.exit(${code}); });`
      : `process.exit(${code});`,
    '',
  ].join('\n');
  const bytes = pack(
    new Map([
      [
        'package.json',
        encoded({
          name: 'runtime',
          bin: { 'ke-connect': 'run.mjs' },
          contracts,
          ...(dependencies === undefined ? {} : { dependencies }),
        }),
      ],
      ['run.mjs', encoded(script)],
      ...Object.entries(files).map(
        ([path, content]) => [path, encoded(content)] as const,
      ),
    ]),
  );
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return { name, bytes, sha256, version: sha256.slice(0, 12) };
};

type Runtime = ReturnType<typeof runtimeOf>;

const servers: Array<Server> = [];

afterEach(async () => {
  await Promise.all(
    servers
      .splice(0)
      .map((server) => new Promise((done) => server.close(done))),
  );
  cleanUp();
  vi.restoreAllMocks();
});

const cloudOf = async (
  answers: ReadonlyArray<Runtime>,
  options: {
    readonly generations?: Readonly<Record<string, number>>;
    readonly serves?: (runtime: Runtime) => Uint8Array;
  } = {},
) => {
  const archives = new Map(
    answers.map((runtime) => [runtime.version, runtime]),
  );
  let asked = 0;
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://cloud');
    if (pathname === '/rpc/cli/latest') {
      const runtime = answers[Math.min(asked++, answers.length - 1)]!;
      response.setHeader('content-type', 'application/json');
      response.end(
        JSON.stringify({
          version: '0.0.7',
          generations: options.generations ?? GENERATIONS,
          url: `http://${request.headers.host}/r/${runtime.version}.tgz`,
          sha256: runtime.sha256,
        }),
      );
      return;
    }
    const runtime = archives.get(pathname.slice(3, -4));
    if (runtime === undefined) {
      response.statusCode = 404;
      response.end();
      return;
    }
    response.end(options.serves?.(runtime) ?? runtime.bytes);
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const OFFLINE = 'http://127.0.0.1:9';

const machine = () => {
  const home = folder();
  const log = join(home, 'log');
  const cache = join(home, 'kestack', 'connect');
  const env = { ...process.env, XDG_CACHE_HOME: home, LOG: log };
  return {
    run: (cloud: string, argv: ReadonlyArray<string> = ['list']) =>
      launch({ argv, env, defaults: { name: 'pc', cloud } }),
    ran: () =>
      existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [],
    folderOf: (runtime: string) => join(cache, 'runtimes', runtime),
    current: () =>
      JSON.parse(readFileSync(join(cache, 'current', 'pc.json'), 'utf8')),
    kept: () =>
      existsSync(join(cache, 'runtimes'))
        ? readdirSync(join(cache, 'runtimes')).sort()
        : [],
  };
};

const said = () => {
  const lines: Array<string> = [];
  vi.spyOn(process.stderr, 'write').mockImplementation((line) => {
    lines.push(String(line));
    return true;
  });
  return lines;
};

const A = runtimeOf({ name: 'A', code: 0, ready: true });
const B = runtimeOf({ name: 'B', code: 0, ready: true });

it('first start downloads the newest Runtime, keeps it and runs it with every argument', async () => {
  const pc = machine();
  const code = await pc.run(await cloudOf([A]), ['add', './x', '--name', 'pc']);
  expect(code).toBe(0);
  expect(pc.ran()).toEqual(['A add ./x --name pc pc']);
  expect(pc.current()).toEqual({ runtime: A.version, previous: null });
  expect(pc.kept()).toEqual([A.version]);
});

it('leaves with the code its Runtime left with', async () => {
  const pc = machine();
  const failing = runtimeOf({ name: 'F', code: 3, ready: true });
  expect(await pc.run(await cloudOf([failing]))).toBe(3);
});

it('starts offline on the Runtime it kept, and says so when it kept none', async () => {
  const pc = machine();
  await pc.run(await cloudOf([A]));
  expect(await pc.run(OFFLINE)).toBe(0);
  expect(pc.ran()).toEqual(['A list pc', 'A list pc']);

  const lines = said();
  expect(await machine().run(OFFLINE)).toBe(1);
  expect(lines.join('')).toContain('no Connect is kept here yet');
});

it('refuses an archive whose sha256 is not the one Cloud named', async () => {
  const pc = machine();
  const lines = said();
  const cloud = await cloudOf([A], { serves: () => B.bytes });
  expect(await pc.run(cloud)).toBe(1);
  expect(lines.join('')).toContain('refused');
  expect(pc.ran()).toEqual([]);
  expect(pc.kept()).toEqual([]);
});

it('starts the newest Runtime when the one running leaves with 75', async () => {
  const pc = machine();
  const restarting = runtimeOf({ name: 'R', code: 75, ready: true });
  expect(await pc.run(await cloudOf([restarting, B]))).toBe(0);
  expect(pc.ran()).toEqual(['R list pc', 'B list pc']);
  expect(pc.current()).toEqual({
    runtime: B.version,
    previous: restarting.version,
  });
});

it('starts the same Runtime again when it leaves with 75 and nothing is newer, but not over and over', async () => {
  const pc = machine();
  const restarting = runtimeOf({ name: 'R', code: 75, ready: true });
  const lines = said();
  expect(await pc.run(await cloudOf([restarting]))).toBe(75);
  expect(pc.ran()).toEqual(Array(4).fill('R list pc'));
  expect(lines.join('')).toContain('no newer Connect this one can start');
});

it('stops restarting when the newer Runtime Cloud names never downloads', async () => {
  const pc = machine();
  const restarting = runtimeOf({ name: 'R', code: 75, ready: true });
  await pc.run(await cloudOf([restarting]));
  const lines = said();
  const broken = await cloudOf([B], { serves: () => A.bytes });
  expect(await pc.run(broken)).toBe(75);
  expect(pc.ran().slice(4)).toEqual(Array(4).fill('R list pc'));
  expect(lines.join('')).toContain('refused');
  expect(lines.join('')).toContain('no newer Connect this one can start');
});

it('never deletes a Runtime a running Computer still uses', async () => {
  const pc = machine();
  const C = runtimeOf({ name: 'C', code: 0, ready: true });
  await pc.run(await cloudOf([A]));
  writeFileSync(join(pc.folderOf(A.version), `.running-${process.pid}`), '');
  await pc.run(await cloudOf([B]));
  await pc.run(await cloudOf([C]));
  expect(pc.kept()).toEqual([A.version, B.version, C.version].sort());
});

it('says it has no Connect when the one it kept lost its program', async () => {
  const pc = machine();
  await pc.run(await cloudOf([A]));
  rmSync(join(pc.folderOf(A.version), 'run.mjs'));
  const lines = said();
  expect(await pc.run(OFFLINE)).toBe(1);
  expect(lines.join('')).toContain('no Connect is kept here yet');
});

it('goes back to the Runtime before when a new one stops before it is ready', async () => {
  const pc = machine();
  await pc.run(await cloudOf([A]));
  const crashing = runtimeOf({ name: 'C', code: 1, ready: false });
  const lines = said();
  expect(await pc.run(await cloudOf([crashing]))).toBe(0);
  expect(pc.ran()).toEqual(['A list pc', 'C list pc', 'A list pc']);
  expect(pc.current()).toEqual({ runtime: A.version, previous: null });
  expect(lines.join('')).toContain('going back');
});

it('stops with why when Cloud no longer speaks with the Runtime before', async () => {
  const pc = machine();
  await pc.run(await cloudOf([A]));
  const crashing = runtimeOf({
    name: 'C',
    code: 1,
    ready: false,
    contracts: { ...GENERATIONS, heartbeat: 2 },
  });
  const lines = said();
  const cloud = await cloudOf([crashing], {
    generations: { ...GENERATIONS, heartbeat: 2 },
  });
  expect(await pc.run(cloud)).toBe(1);
  expect(pc.ran()).toEqual(['A list pc', 'C list pc']);
  expect(lines.join('')).toContain('no longer works');
  expect(lines.join('')).toContain('heartbeat');
});

it('keeps a new Runtime that was stopped before it was ready', async () => {
  const pc = machine();
  await pc.run(await cloudOf([A]));
  const interrupted = runtimeOf({ name: 'I', code: 130, ready: false });
  expect(await pc.run(await cloudOf([interrupted]))).toBe(130);
  expect(pc.ran()).toEqual(['A list pc', 'I list pc']);
  expect(pc.current()).toEqual({
    runtime: interrupted.version,
    previous: A.version,
  });
});

it('installs what a Runtime needs exactly as its lockfile pins it', async () => {
  const pc = machine();
  const needing = runtimeOf({ name: 'D', code: 0, ready: true, ...DEPENDENCY });
  expect(await pc.run(await cloudOf([needing]))).toBe(0);
  expect(pc.kept()).toEqual([needing.version]);
  expect(
    existsSync(join(pc.folderOf(needing.version), 'node_modules', 'dep')),
  ).toBe(true);
});

it('refuses a Runtime whose dependencies no lockfile pins', async () => {
  const pc = machine();
  const lines = said();
  const unpinned = runtimeOf({
    name: 'U',
    code: 0,
    ready: true,
    dependencies: DEPENDENCY.dependencies,
    files: { 'dep/package.json': DEPENDENCY.files['dep/package.json'] },
  });
  expect(await pc.run(await cloudOf([unpinned]))).toBe(1);
  expect(lines.join('')).toContain('npm could not install');
  expect(pc.kept()).toEqual([]);
});

it('finds the contracts Cloud broke as the Cloud contract does', () => {
  const own = { heartbeat: 1, agents: 1, chats: 2 };
  for (const reported of [
    null,
    own,
    { heartbeat: 1 },
    { heartbeat: 2, agents: 1, chats: 3 },
    { other: 5, chats: 1 },
  ])
    expect(brokenContracts(reported, own)).toEqual(fromContract(reported, own));
});

it('asks Cloud where the Cloud contract says', () => {
  expect(LATEST_PATH).toBe(CLI_LATEST_PATH);
});

it('takes the answer the Cloud contract sends, and refuses it without any of its fields', () => {
  const answer = Schema.encodeSync(CliLatest)({
    version: '0.0.7',
    generations: GENERATIONS,
    url: 'https://connect.example/cli/runtime.tgz',
    sha256: A.sha256,
  });
  expect(isLatest(answer)).toBe(true);
  for (const field of Object.keys(CliLatest.fields)) {
    const { [field]: _, ...without } = answer as Record<string, unknown>;
    expect(isLatest(without)).toBe(false);
  }
});
