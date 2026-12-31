import {
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Run, Started } from '@kestack/workbench/scenario';

const SDK = fileURLToPath(new URL('../../../connect/sdk', import.meta.url));

const packageIn = (folder: string) =>
  JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));

const link = (folder: string, name: string, target: string) => {
  const place = join(folder, 'node_modules', name);
  mkdirSync(dirname(place), { recursive: true });
  symlinkSync(target, place);
};

export const writeLocalApp = async (
  run: Run,
  computer: Started,
  app: { readonly id: string; readonly name: string },
) => {
  const [user] = globSync(join(await run.data(computer), '**/users/*'));
  const folder = join(user!, 'sources', app.id);
  cpSync(join(SDK, 'starter'), folder, { recursive: true });
  const starter = packageIn(folder);
  writeFileSync(
    join(folder, 'package.json'),
    JSON.stringify({ ...starter, connect: { ...starter.connect, ...app } }),
  );
  const { name, dependencies, devDependencies } = packageIn(SDK);
  link(folder, name, SDK);
  for (const used of Object.keys({ ...dependencies, ...devDependencies })) {
    const at = join(SDK, 'node_modules', used);
    if (existsSync(at)) link(folder, used, at);
  }
  return folder;
};

export const changeCode = (
  folder: string,
  file: string,
  from: string,
  to: string,
) => {
  const at = join(folder, file);
  writeFileSync(at, readFileSync(at, 'utf8').replaceAll(from, to));
};
