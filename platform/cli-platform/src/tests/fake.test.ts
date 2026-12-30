import { Effect, Fiber, Schema } from 'effect';
import { expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { cliPlatform } from '../fake.ts';
import {
  Background,
  Database,
  Downloads,
  Folder,
  SingleInstance,
} from '../index.ts';

type Services = Background | Database | Downloads | Folder | SingleInstance;

const wanted = {
  name: 'connect-server',
  url: 'https://connect.test/server.js',
  sha256: 'a'.repeat(64),
};
const another = { ...wanted, sha256: 'b'.repeat(64) };

const inWorld = <A, E>(
  use: (
    press: (
      fake: string,
      control: string,
      payload?: object,
    ) => Effect.Effect<'done', string>,
  ) => Effect.Effect<A, E, Services>,
) => {
  const world = FakeWorld.make(cliPlatform);
  return Effect.runPromise(
    use((fake, control, payload = {}) =>
      world.control(fake, control, payload),
    ).pipe(Effect.provide(world.layer)),
  );
};

it('takes the internet away from every fake that needs it', async () => {
  const result = await inWorld((press) =>
    Effect.gen(function* () {
      const downloads = yield* Downloads;
      const background = yield* Background;
      const path = yield* downloads.get(wanted);
      yield* press('network', 'GoOffline');
      const kept = yield* downloads.get(wanted);
      const refused = yield* Effect.flip(downloads.get(another));
      const notOn = yield* Effect.flip(background.turnOn({ file: 'me.js' }));
      yield* press('network', 'ComeBack');
      const on = yield* background.turnOn({ file: 'me.js' });
      return { path, kept, reason: refused.reason, why: notOn.message, on };
    }),
  );
  expect(result.path).toBe(
    '/fake/downloads/connect-server-aaaaaaaaaaaa/server.js',
  );
  expect(result.kept).toBe(result.path);
  expect(result.reason).toBe('not-downloaded');
  expect(result.why).toContain('there is no internet');
  expect(result.on).toBe('started');
});

it('fails a held download when the internet goes away meanwhile', async () => {
  const reason = await inWorld((press) =>
    Effect.gen(function* () {
      const downloads = yield* Downloads;
      yield* press('downloads', 'HoldDownloads');
      const held = yield* Effect.forkChild(Effect.flip(downloads.get(wanted)));
      yield* Effect.yieldNow;
      yield* press('network', 'GoOffline');
      yield* press('downloads', 'LetDownloadsArrive');
      return (yield* Fiber.join(held)).reason;
    }),
  );
  expect(reason).toBe('not-downloaded');
});

it('holds a download until it is let go, and can damage the next', async () => {
  const reason = await inWorld((press) =>
    Effect.gen(function* () {
      const downloads = yield* Downloads;
      yield* press('downloads', 'HoldDownloads');
      const held = yield* Effect.forkChild(downloads.get(wanted));
      yield* Effect.yieldNow;
      expect(held.pollUnsafe()).toBeUndefined();
      yield* press('downloads', 'LetDownloadsArrive');
      yield* Fiber.join(held);
      yield* press('downloads', 'DamageDownloads');
      const damaged = yield* Effect.flip(downloads.get(another));
      expect((yield* downloads.list).map(({ name }) => name)).toEqual([
        'connect-server',
      ]);
      return damaged.reason;
    }),
  );
  expect(reason).toBe('wrong-sha256');
});

it('updates, stops and restarts a background program as the computer does', async () => {
  const seen = await inWorld((press) =>
    Effect.gen(function* () {
      const { turnOn, turnOff, status } = yield* Background;
      const me = { file: 'me.js' };
      const before = yield* status;
      yield* press('background', 'RunAnotherVersion');
      const updated = yield* turnOn(me);
      const again = yield* turnOn(me);
      yield* press('background', 'Stop');
      const stopped = yield* status;
      yield* press('background', 'RestartComputer');
      const restarted = yield* status;
      yield* turnOff;
      yield* press('background', 'RestartComputer');
      return [before, updated, again, stopped, restarted, yield* status];
    }),
  );
  expect(seen).toEqual([
    'off',
    'updated',
    'already-running',
    'stopped',
    'running',
    'off',
  ]);
});

it('refuses to run beside another instance', async () => {
  const tag = await inWorld((press) =>
    Effect.gen(function* () {
      const { claim } = yield* SingleInstance;
      yield* press('singleInstance', 'StartAnother');
      const refused = yield* Effect.scoped(Effect.flip(claim));
      yield* press('singleInstance', 'StopAnother');
      yield* Effect.scoped(claim);
      yield* Effect.scoped(claim);
      return refused._tag;
    }),
  );
  expect(tag).toBe('AlreadyRunning');
});

it('keeps JSON files, and starts again from one that is damaged', async () => {
  const values = await inWorld((press) =>
    Effect.gen(function* () {
      const folder = yield* Folder;
      const file = folder.json('settings.json', {
        schema: Schema.Struct({ connect: Schema.NullOr(Schema.String) }),
        default: { connect: null },
      });
      const set = yield* file.set({ connect: '1.4' });
      yield* press('folder', 'DamageFile', { name: 'settings.json' });
      return [set, yield* file.get];
    }),
  );
  expect(values).toEqual([{ connect: '1.4' }, { connect: null }]);
});

it('keeps what a database held while the world is open', async () => {
  const result = await inWorld((press) =>
    Effect.gen(function* () {
      const { open } = yield* Database;
      yield* Effect.scoped(
        Effect.flatMap(open('connect.db'), (driver) =>
          driver.run('CREATE TABLE todos (id TEXT)'),
        ),
      );
      yield* press('database', 'StopOpening');
      const refused = yield* Effect.scoped(Effect.flip(open('connect.db')));
      yield* press('database', 'OpenAgain');
      const rows = yield* Effect.scoped(
        Effect.flatMap(open('connect.db'), (driver) =>
          driver.all('SELECT * FROM todos'),
        ),
      );
      return { refused: refused._tag, rows };
    }),
  );
  expect(result).toEqual({ refused: 'DatabaseFailed', rows: [] });
});

it('puts a download at a name in the folder only once it arrived', async () => {
  const seen = await inWorld((press) =>
    Effect.gen(function* () {
      const downloads = yield* Downloads;
      const folder = yield* Folder;
      yield* press('downloads', 'HoldDownloads');
      const held = yield* Effect.forkChild(
        downloads.getAt(wanted, 'apps/todos/1.0.0/server.mjs'),
      );
      yield* Effect.yieldNow;
      const before = yield* folder.list('apps/todos');
      yield* press('downloads', 'LetDownloadsArrive');
      const path = yield* Fiber.join(held);
      return { before, path, after: yield* folder.list('apps/todos') };
    }),
  );
  expect(seen).toEqual({
    before: [],
    path: '/fake/apps/todos/1.0.0/server.mjs',
    after: ['1.0.0'],
  });
});
