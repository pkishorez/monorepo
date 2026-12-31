import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Tunnel } from '../../contract/index.ts';
import { portlessTunnelLayer } from '../index.ts';

afterEach(() => vi.unstubAllEnvs());

const withPortless = (script: string) => {
  const folder = mkdtempSync(join(tmpdir(), 'portless-'));
  writeFileSync(join(folder, 'portless'), `#!/bin/sh\n${script}`);
  chmodSync(join(folder, 'portless'), 0o755);
  vi.stubEnv('PATH', `${folder}:/bin:/usr/bin`);
  return () => readFileSync(join(folder, 'asked'), 'utf8');
};

const open = Effect.gen(function* () {
  const { address } = yield* (yield* Tunnel).open;
  return address;
}).pipe(
  Effect.scoped,
  Effect.result,
  Effect.provide(portlessTunnelLayer('http://127.0.0.1:4000', 'computers.ada')),
);

it('gives the address portless has for it, with no branch in it, and takes it back at the end', async () => {
  const asked = withPortless(
    'echo "$@" >> "$(dirname "$0")/asked"; [ "$1 $2" = "get --no-worktree" ] && echo "https://$3.test"; exit 0',
  );
  expect(await Effect.runPromise(open)).toMatchObject({
    success: 'https://4000.computers.ada.test',
  });
  expect(asked()).toBe(
    [
      'alias 4000.computers.ada 4000',
      'get --no-worktree 4000.computers.ada',
      'alias --remove 4000.computers.ada',
      '',
    ].join('\n'),
  );
});

it('says why portless refused', async () => {
  withPortless('echo "Already registered" >&2; exit 1');
  expect(await Effect.runPromise(open)).toMatchObject({
    failure: { message: 'Already registered' },
  });
});
