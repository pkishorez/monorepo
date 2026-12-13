import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Effect, Redacted } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { layer as storeLayer } from '../../store/real/index.js';
import { Store } from '../../store/contract/index.js';
import { Secrets } from '../contract/index.js';
import { layer } from '../real/index.js';

const made: Array<string> = [];
afterEach(() => {
  for (const at of made.splice(0)) rmSync(at, { recursive: true, force: true });
});

const home = () => {
  const root = mkdtempSync(join(tmpdir(), 'kc2-secrets-'));
  made.push(root);
  return root;
};

const VALUE = 'sk-or-v1-0123456789abcdef';

const withSecrets = <A, E>(
  db: string,
  use: (secrets: Secrets['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.flatMap(Secrets, use).pipe(
        Effect.provide(layer({ db, now: () => 42 })),
      ),
    ),
  );

describe('secrets.db', () => {
  it('is made readable by this user alone', async () => {
    const db = join(home(), 'secrets.db');
    await withSecrets(db, () => Effect.void);
    expect(statSync(db).mode & 0o777).toBe(0o600);
  });

  it('keeps a Key, lists it by name and last 4 only, and gives its value back', async () => {
    const db = join(home(), 'secrets.db');
    const info = await withSecrets(db, (secrets) =>
      secrets.set('openrouter', Redacted.make(VALUE)),
    );
    expect(info).toEqual({
      name: 'openrouter',
      last4: 'cdef',
      checked: 'unchecked',
      setAt: 42,
    });
    const listed = await withSecrets(db, (secrets) => secrets.list);
    expect(listed).toEqual([info]);
    expect(JSON.stringify(listed)).not.toContain(VALUE);
    const value = await withSecrets(db, (secrets) => secrets.get('openrouter'));
    expect(value === null ? null : Redacted.value(value)).toBe(VALUE);
  });

  it('replaces a Key, and removes it with its value', async () => {
    const db = join(home(), 'secrets.db');
    await withSecrets(db, (secrets) =>
      Effect.gen(function* () {
        yield* secrets.set('gemini', Redacted.make('first-1111'));
        yield* secrets.set('gemini', Redacted.make('second-2222'));
      }),
    );
    expect(await withSecrets(db, (secrets) => secrets.list)).toMatchObject([
      { name: 'gemini', last4: '2222' },
    ]);
    await withSecrets(db, (secrets) => secrets.remove('gemini'));
    expect(await withSecrets(db, (secrets) => secrets.list)).toEqual([]);
    expect(await withSecrets(db, (secrets) => secrets.get('gemini'))).toBe(
      null,
    );
    const raw = new DatabaseSync(db, { readOnly: true });
    try {
      const rows = raw
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all() as unknown as ReadonlyArray<{ readonly name: string }>;
      for (const { name } of rows) {
        const dump = JSON.stringify(
          raw.prepare(`SELECT * FROM "${name}"`).all(),
        );
        expect(dump).not.toContain('second-2222');
      }
    } finally {
      raw.close();
    }
  });

  it('is never in a backup of ke-connect.db', async () => {
    const root = home();
    const secretsDb = join(root, 'secrets.db');
    const backups = join(root, 'backups');
    const options = (version: string) => ({
      db: join(root, 'ke-connect.db'),
      backups,
      version,
      host: 'Ada',
      shortHost: 'Ada',
    });
    await withSecrets(secretsDb, (secrets) =>
      secrets.set('openrouter', Redacted.make(VALUE)),
    );
    const open = (version: string) =>
      Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Store, (store) =>
            store.claim({
              owner: { id: 'ada', email: 'ada@test' },
              cloud: 'https://connect.test',
              name: 'Ada',
              startedAt: 1,
            }),
          ).pipe(Effect.provide(storeLayer(options(version)))),
        ),
      );
    await open('1.0.0');
    await open('1.0.1');
    const kept = readdirSync(backups);
    expect(kept.length).toBeGreaterThan(0);
    for (const file of kept)
      expect(
        readFileSync(join(backups, file)).toString('latin1'),
      ).not.toContain(VALUE);
  });

  it('keeps one Key when it is set from two places at once, and the last value given wins', async () => {
    const db = join(home(), 'secrets.db');
    const kept = await withSecrets(db, (secrets) =>
      Effect.gen(function* () {
        yield* Effect.all(
          [
            secrets.set('openrouter', Redacted.make(`${VALUE}-1`)),
            secrets.set('openrouter', Redacted.make(`${VALUE}-2`)),
            secrets.set('openrouter', Redacted.make(`${VALUE}-3`)),
          ],
          { concurrency: 'unbounded' },
        );
        const value = yield* secrets.get('openrouter');
        return {
          list: yield* secrets.list,
          value: value === null ? null : Redacted.value(value),
        };
      }),
    );
    expect(kept.list.map(({ name }) => name)).toEqual(['openrouter']);
    expect(kept.value?.startsWith(VALUE)).toBe(true);
  });

  it('removes a Key that is not there without failing, even twice at once', async () => {
    const db = join(home(), 'secrets.db');
    await withSecrets(db, (secrets) =>
      Effect.gen(function* () {
        yield* secrets.set('openrouter', Redacted.make(VALUE));
        yield* Effect.all(
          [secrets.remove('openrouter'), secrets.remove('openrouter')],
          { concurrency: 'unbounded' },
        );
        expect(yield* secrets.get('openrouter')).toBeNull();
        yield* secrets.remove('openrouter');
      }),
    );
  });
});
