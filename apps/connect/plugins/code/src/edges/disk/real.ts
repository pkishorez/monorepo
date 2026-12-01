import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Disk } from './contract.ts';

const SCRATCH = 'scratch';

const fileOf = (command: string) =>
  process.platform === 'win32' ? `${command}.exe` : command;

const onPath = (command: string): string | null =>
  (process.env['PATH'] ?? '')
    .split(delimiter)
    .filter((folder) => folder !== '')
    .map((folder) => join(folder, fileOf(command)))
    .find(existsSync) ?? null;

const scratchFolder = () => {
  const folder = join(process.env['PLUGIN_DATA'] ?? tmpdir(), SCRATCH);
  mkdirSync(folder, { recursive: true });
  return folder;
};

export const realDisk = Layer.succeed(
  Disk,
  Disk.of({
    find: (command) => Effect.sync(() => onPath(command)),
    scratch: Effect.sync(scratchFolder),
  }),
);
