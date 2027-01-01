import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { openCloudflared } from '../real/actor-tunnel/effects/cloudflared.js';

const LOCAL = 'http://127.0.0.1:1';

const withCloudflared = (script: string) => {
  const folder = mkdtempSync(join(tmpdir(), 'cloudflared-'));
  const program = join(folder, 'cloudflared');
  writeFileSync(program, `#!/bin/sh\n${script}\n`);
  chmodSync(program, 0o755);
  vi.stubEnv('PATH', `${folder}${delimiter}${process.env['PATH']}`);
  return folder;
};

const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const open = <A>(
  then: (
    opened: Effect.Success<ReturnType<typeof openCloudflared>>,
  ) => Effect.Effect<A>,
) =>
  Effect.runPromise(
    Effect.scoped(Effect.flatMap(openCloudflared(LOCAL), then)),
  );

afterEach(() => vi.unstubAllEnvs());

it('answers the address once it is connected, and ends with the tunnel', async () => {
  const folder = withCloudflared(
    `echo $$ > "$(dirname "$0")/pid"
echo "INF https://one-two.trycloudflare.com" >&2
echo "INF Registered tunnel connection" >&2
exec sleep 60`,
  );
  const pid = () => Number(readFileSync(join(folder, 'pid'), 'utf8'));
  await open(({ address }) =>
    Effect.sync(() => {
      expect(address).toBe('https://one-two.trycloudflare.com');
      expect(isAlive(pid())).toBe(true);
    }),
  );
  await expect.poll(() => isAlive(pid()), { timeout: 5_000 }).toBe(false);
});

it('says what went wrong, or that it is not on this computer', async () => {
  withCloudflared('echo "ERR too many requests" >&2; exit 1');
  await expect(open(() => Effect.void)).rejects.toThrow('too many requests');
  vi.stubEnv('PATH', '/nowhere');
  await expect(open(() => Effect.void)).rejects.toThrow(
    'brew install cloudflared',
  );
});
