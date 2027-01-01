import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { expect, it } from 'vitest';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import { CliPlatform } from '@kestack/cli-platform/node';
import { nodeAccountsLayer } from '../real/index.ts';

it('keeps an account in Connect’s own folder, wherever Connect was started', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'accounts-')));
  const { home } = await Effect.flatMap(Accounts, ({ place }) =>
    place('openai', []),
  ).pipe(
    Effect.provide(
      nodeAccountsLayer('users/ada/accounts').pipe(
        Layer.provide(
          CliPlatform.layer({ app: 'connect', environment: 'local', folder }),
        ),
      ),
    ),
    Effect.runPromise,
  );
  await rm(folder, { recursive: true });
  expect(home.startsWith(`${folder}/`)).toBe(true);
});
