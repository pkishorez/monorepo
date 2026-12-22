import { mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Secrets } from '../contract/index.js';
import { secretsLayer } from '../real/index.js';

it('keeps values for one project, for this user only', () => {
  const dataFolder = mkdtempSync(join(tmpdir(), 'secrets-'));
  return Effect.runPromise(
    Effect.gen(function* () {
      const secrets = yield* Secrets;
      expect(yield* secrets.read('shop')).toEqual({});
      yield* secrets.keep('shop', { ID: 'one' });
      yield* secrets.keep('shop', { KEY: 'two' });
      yield* secrets.keep('blog', { ID: 'other' });
      expect(yield* secrets.read('shop')).toEqual({ ID: 'one', KEY: 'two' });
      expect(statSync(join(dataFolder, 'secrets.json')).mode & 0o777).toBe(
        0o600,
      );
    }).pipe(Effect.provide(secretsLayer({ dataFolder }))),
  );
});
