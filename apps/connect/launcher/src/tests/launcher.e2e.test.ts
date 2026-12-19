import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  LauncherForConnectServer,
  PATH,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import {
  CLOUD,
  computers,
  press,
  startCloud,
  stopCloud,
} from './fixtures/cloud.ts';

const MINUTES = 5 * 60 * 1000;
const HOME = join(homedir(), '.cache', 'kestack launcher e2e');
const ROOT = join(HOME, 'kestack', 'connect', 'local');
const PROGRAM = fileURLToPath(
  new URL('../../dist/connect.mjs', import.meta.url),
);

const connect = async (
  args: ReadonlyArray<string> = [],
  heard: (line: string) => Promise<void> = () => Promise.resolve(),
) => {
  const child = spawn(process.execPath, [PROGRAM, ...args, '--env', 'local'], {
    env: {
      ...process.env,
      XDG_DATA_HOME: HOME,
      CLOUD_URL: CLOUD,
      AUTH_URL: CLOUD,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let told = '';
  const hear = (text: Buffer) => {
    told += text;
    void heard(`${text}`);
  };
  child.stdout.on('data', hear);
  child.stderr.on('data', hear);
  const code = await new Promise((next) => child.once('close', next));
  return { code, told };
};

const connectAndSignIn = () =>
  connect([], async (line) => {
    const signIn = /code=(\w+)/.exec(line)?.[1];
    if (signIn !== undefined) await press('sign-in', signIn);
  });

const pids = (name: string): ReadonlyArray<number> => {
  const all = execFileSync('ps', ['-axww', '-o', 'pid=,command='], {
    encoding: 'utf8',
  });
  return all
    .split('\n')
    .filter((line) => line.includes(ROOT) && line.includes(name))
    .map((line) => Number.parseInt(line, 10));
};

const launchers = () => pids('/program/connect.mjs');
const connects = () => pids('/connect-server.mjs');

const eventually = <A>(read: () => A | Promise<A>) =>
  expect.poll(read, { timeout: 90_000, interval: 200 });

const lastHeard = async () => {
  const [computer] = await computers();
  return `${computer?.connectVersion} ${computer?.status}`;
};

const asConnectWould = () => {
  const log = readFileSync(join(ROOT, 'logs', 'background.log'), 'utf8');
  const url = [...log.matchAll(/Listening to Connect on (\S+)/g)].at(-1)?.[1];
  return RpcClient.make(LauncherForConnectServer).pipe(
    Effect.flatMap((launcher) => launcher.CheckForUpdate()),
    Effect.scoped,
    Effect.provide(client(LauncherForConnectServer, { url: `${url}${PATH}` })),
    Effect.runPromise,
  );
};

const publish = async (
  button: 'publish' | 'publish-broken',
  version: string,
) => {
  await press(button, version);
  await asConnectWould();
};

const crash = async () => {
  const before = launchers();
  process.kill(before[0]!, 'SIGKILL');
  await eventually(launchers).not.toEqual(before);
  await eventually(() => launchers().length).toBe(1);
};

const until = async (status: string) => {
  await eventually(lastHeard).toBe(status);
  await eventually(() => connects().length).toBe(1);
};

beforeAll(async () => {
  rmSync(HOME, { recursive: true, force: true });
  mkdirSync(HOME, { recursive: true });
  await startCloud();
}, MINUTES);

afterAll(async () => {
  await connect(['stop']);
  await stopCloud();
  rmSync(HOME, { recursive: true, force: true });
}, MINUTES);

it(
  'signs in from a link, and runs Connect in the background',
  async () => {
    expect((await connect(['status'])).told).toContain('Connect is off');
    const { code, told } = await connectAndSignIn();
    expect(told).toContain('Signed in as ada@kestack.test.');
    expect(told).toContain('Connect is running');
    expect(code).toBe(0);
    await until('0.0.0 Running');
    expect(launchers()).toHaveLength(1);
    const { told: status } = await connect(['status']);
    expect(status).toContain('Connect is on.');
    expect(status).toContain('Connect 0.0.0: Running');
  },
  MINUTES,
);

it(
  'asks for nothing and starts nothing when it runs already',
  async () => {
    const before = [...launchers(), ...connects()];
    const { told } = await connect();
    expect(told).toContain('Connect is already running, all good.');
    expect([...launchers(), ...connects()]).toEqual(before);
  },
  MINUTES,
);

it(
  'starts Connect again when it crashes',
  async () => {
    const before = connects();
    process.kill(before[0]!, 'SIGKILL');
    await eventually(connects).not.toEqual(before);
    await until('0.0.0 Running');
  },
  MINUTES,
);

it(
  'leaves no Connect behind when the Launcher crashes, and comes back',
  async () => {
    const before = connects();
    await crash();
    await eventually(() =>
      connects().filter((pid) => before.includes(pid)),
    ).toEqual([]);
    await until('0.0.0 Running');
  },
  MINUTES,
);

it(
  'updates to the Connect its User chose, in the same Launcher',
  async () => {
    const before = launchers();
    await publish('publish', '1.5.0');
    await until('1.5.0 Running');
    expect(launchers()).toEqual(before);
  },
  MINUTES,
);

it(
  'says why a broken Connect does not start, until a fixed one is out',
  async () => {
    await publish('publish-broken', '1.6.0');
    await eventually(lastHeard).toBe('1.6.0 Failed');
    expect((await computers())[0]?.why).toContain(
      'Connect is broken on purpose',
    );
    expect((await connect(['status'])).told).toContain(
      'Connect is broken on purpose',
    );
    await publish('publish', '1.7.0');
    await until('1.7.0 Running');
  },
  MINUTES,
);

it(
  'runs the last Connect while Cloud is away',
  async () => {
    const before = connects();
    await stopCloud();
    await crash();
    await eventually(
      () => connects().filter((pid) => !before.includes(pid)).length,
    ).toBe(1);
    const status = () =>
      JSON.parse(readFileSync(join(ROOT, 'status.json'), 'utf8')) as unknown;
    await eventually(status).toEqual({
      connect: { version: '1.7.0', status: 'Running', why: null },
    });
  },
  MINUTES,
);

it(
  'stops Connect when the sign-in is no longer good',
  async () => {
    await startCloud();
    await eventually(connects).toEqual([]);
    expect(launchers()).toHaveLength(1);
    expect((await connect(['status'])).told).toContain(
      'This computer is signed out.',
    );
  },
  MINUTES,
);

it(
  'starts Connect for a new sign-in, in the same Launcher',
  async () => {
    const before = launchers();
    const { told } = await connectAndSignIn();
    expect(told).toContain('Signed in as ada@kestack.test.');
    expect(told).toContain('Connect is already running, all good.');
    await until('0.0.0 Running');
    expect(launchers()).toEqual(before);
  },
  MINUTES,
);

it(
  'stops Connect with the Launcher',
  async () => {
    expect((await connect(['stop'])).told).toContain('Connect is off.');
    await eventually(() => [...launchers(), ...connects()]).toEqual([]);
  },
  MINUTES,
);
