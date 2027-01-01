import { spawn } from 'node:child_process';
import type { StdioNull, StdioPipe } from 'node:child_process';
import { keeperProgram } from './keeper.js';

const KEEPER = keeperProgram(5000);

export const spawnKept = (
  command: string,
  {
    output,
    ...options
  }: {
    readonly cwd?: string;
    readonly env?: NodeJS.ProcessEnv;
    readonly output: readonly [
      StdioNull | StdioPipe | number,
      StdioNull | StdioPipe | number,
    ];
  },
) => {
  const kept = spawn(process.execPath, ['-e', KEEPER, command], {
    ...options,
    detached: true,
    stdio: ['pipe', ...output],
  });
  kept.stdin?.on('error', () => undefined);
  return { kept, end: () => void kept.stdin?.end() };
};
