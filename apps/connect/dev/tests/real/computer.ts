import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { startComputer } from '@kestack/connect/testing';
import { freePort } from './ports.ts';

const [name, cloud, home] = process.argv.slice(2);
if (name === undefined || cloud === undefined || home === undefined)
  throw new Error('computer.ts <name> <cloud> <home>');

const runtime = mkdtempSync('/tmp/kc-real-');

const running = await startComputer({
  name,
  cloud,
  where: {
    env: {
      ...process.env,
      XDG_DATA_HOME: join(home, 'share'),
      XDG_CACHE_HOME: join(home, 'cache'),
      XDG_RUNTIME_DIR: runtime,
    },
    platform: process.platform,
    home,
  },
  packages: join(home, 'packages'),
  port: await freePort(),
  tunnel: (port) => `https://127.0.0.1:${port}`,
  fetch: globalThis.fetch,
  heartbeatEvery: 2000,
});

const stop = () =>
  void running.stop().then(() => {
    rmSync(runtime, { recursive: true, force: true });
    process.exit(0);
  });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
