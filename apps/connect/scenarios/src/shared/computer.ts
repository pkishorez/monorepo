import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Run, Started } from '@kestack/workbench/scenario';
import { until } from './page.ts';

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
