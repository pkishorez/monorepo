import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Run, Started } from '@kestack/workbench/scenario';
import { until } from './page.ts';

const PROGRAMS = {
  Todos: '/apps/todos/',
  Connect: '/downloads/connect-server-',
};

const TODOS = /apps\/todos\/data\/app\.sqlite(-wal)?$/;

export const savedOn = async (run: Run, computer: Started, todo: string) => {
  const data = await run.data(computer);
  await until(async () => {
    const files = await readdir(data, { recursive: true });
    const kept = await Promise.all(
      files
        .filter((file) => TODOS.test(file))
        .map((file) => readFile(join(data, file))),
    );
    return kept.some((bytes) => bytes.includes(todo));
  }).toBe(true);
};

export const crash = async (
  run: Run,
  computer: Started,
  what: keyof typeof PROGRAMS,
) => {
  const data = await run.data(computer);
  await promisify(execFile)('pkill', [
    '-KILL',
    '-f',
    `node ${data}.*${PROGRAMS[what]}`,
  ]);
};
