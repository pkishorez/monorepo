import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = 14519;
const FOLDER = fileURLToPath(new URL('../../../../cloud/', import.meta.url));

export interface KnownComputer {
  readonly computerId: string;
  readonly connectVersion: string;
  readonly status: string;
  readonly why: string | null;
}

export const CLOUD = `http://localhost:${PORT}`;

let running: ChildProcess | null = null;

const answers = () =>
  fetch(CLOUD).then(
    ({ ok }) => ok,
    () => false,
  );

export const startCloud = async () => {
  running = spawn(
    process.execPath,
    ['--conditions=@kestack/source', '--import=tsx', 'src/test-cloud.ts'],
    {
      cwd: FOLDER,
      env: { ...process.env, PORT: `${PORT}` },
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  while (!(await answers())) {
    if (running.exitCode !== null)
      throw new Error('The test Cloud did not start');
    await new Promise((next) => setTimeout(next, 100));
  }
};

export const stopCloud = async () => {
  const stopping = running;
  running = null;
  if (stopping === null) return;
  const stopped = new Promise((next) => stopping.once('exit', next));
  stopping.kill('SIGKILL');
  await stopped;
};

export const press = async (button: string, given: string) => {
  const { status } = await fetch(
    `${CLOUD}/test/${button}/${encodeURIComponent(given)}`,
    { method: 'POST', redirect: 'manual' },
  );
  if (status !== 303) throw new Error(`${button} was refused: ${status}`);
};

export const computers = async () =>
  (await (
    await fetch(`${CLOUD}/test/computers`)
  ).json()) as ReadonlyArray<KnownComputer>;
