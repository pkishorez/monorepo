#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// In the kestack monorepo, where its source sits beside this file, run that
// with every workspace package read from source (ADR 0017), so a change needs
// no build. Published, only dist/ is there.
const source = fileURLToPath(new URL('../src/cli/cli.ts', import.meta.url));
if (existsSync(source)) {
  const { status, signal } = spawnSync(
    process.execPath,
    [
      '--conditions=@kestack/source',
      `--import=${import.meta.resolve('tsx')}`,
      source,
      ...process.argv.slice(2),
    ],
    { stdio: 'inherit' },
  );
  if (signal) process.kill(process.pid, signal);
  process.exit(status ?? 1);
}
await import('../dist/cli/cli.js');
