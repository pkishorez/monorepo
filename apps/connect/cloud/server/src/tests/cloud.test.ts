import { Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import { fakeGuard, fakeSignIn, fakeSigning } from '@kestack/auth-toolkit/fake';
import * as forCloudUi from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import * as forConnectServer from '@kestack/connect-contracts/cloud-server/for-connect-server';
import * as forConnectUi from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import * as forLauncher from '@kestack/connect-contracts/cloud-server/for-launcher';
import { fileKey, releaseBuilt } from '@kestack/connect-releases';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { cloudHandler } from '../index.ts';
import { app, built, builtFor, freshCloud, SITE } from './fixture.ts';

const OLD = built('1', app('todos'));
const NEW = built('1', app('todos', '2'), app('notes'));

const MACBOOK = 'macbook';
const MINI = 'mini';

const AT_MINI = {
  _tag: 'Online',
  address: 'https://mini.trycloudflare.com',
  key: 'the-key-of-mini',
} as const;

const fileAt = (sha256: string) => ({
  url: `${SITE}/releases/${fileKey(sha256)}`,
  sha256,
});

const askCloud = Effect.gen(function* () {
  const launcher = yield* RpcClient.make(
    forLauncher.CloudServerForLauncher,
  ).pipe(
    Effect.provide(
      client(forLauncher.CloudServerForLauncher, {
        url: `${SITE}${forLauncher.PATH}`,
      }),
    ),
  );
  const connectServer = yield* RpcClient.make(
    forConnectServer.CloudServerForConnectServer,
  ).pipe(
    Effect.provide(
      client(forConnectServer.CloudServerForConnectServer, {
        url: `${SITE}${forConnectServer.PATH}`,
      }),
    ),
  );
  const cloudUi = yield* RpcClient.make(forCloudUi.CloudServerForCloudUi).pipe(
    Effect.provide(
      client(forCloudUi.CloudServerForCloudUi, {
        url: `${SITE}${forCloudUi.PATH}`,
      }),
    ),
  );
  const connectUi = yield* RpcClient.make(
    forConnectUi.CloudServerForConnectUi,
  ).pipe(
    Effect.provide(
      client(forConnectUi.CloudServerForConnectUi, {
        url: `${SITE}${forConnectUi.PATH}`,
      }),
    ),
  );
  return {
    ...connectUi,
    release: cloudUi['Release.Get'](),
    rescue: cloudUi['Release.Update'](),
    launcherChecksIn: launcher['Computer.CheckIn']({
      computerId: MACBOOK,
      name: 'MacBook',
      launcherVersion: '1.0.0',
      problem: null,
    }),
    miniChecksIn: launcher['Computer.CheckIn']({
      computerId: MINI,
      name: 'Mini',
      launcherVersion: '1.0.0',
      problem: null,
    }),
    miniIsOnline: (serverSha256: string) =>
      connectServer['Computer.CheckIn']({
        computerId: MINI,
        serverSha256,
        status: AT_MINI,
      }),
    connectChecksIn: (serverSha256: string) =>
      connectServer['Computer.CheckIn']({
        computerId: MACBOOK,
        serverSha256,
        status: { _tag: 'Offline', why: 'Starting' },
      }),
  };
});

const signedIn = async (
  work: (
    ask: Effect.Success<typeof askCloud>,
    offer: (files: typeof OLD) => Effect.Effect<void>,
  ) => Effect.Effect<void, unknown>,
) => {
  const cloud = freshCloud();
  await cloud.offer(OLD);
  const ada = fakeSignIn('ada@kestack.test', MACBOOK);
  const handler = cloudHandler({
    site: SITE,
    services: cloud.services,
    guardFor: (callers, address) => fakeGuard({ callers, address, as: ada }),
  });
  await Effect.flatMap(askCloud, (ask) =>
    work(ask, (files) => Effect.promise(() => cloud.offer(files))),
  ).pipe(
    Effect.scoped,
    Effect.provide(
      Layer.merge(
        fakeSigning(ada),
        Layer.succeed(FetchHttpClient.Fetch)((input, init) =>
          handler(new Request(input, init)),
        ),
      ),
    ),
    Effect.runPromise,
  );
};

it('gives an account its Connect when its first computer checks in, and keeps it once that is removed', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      expect(yield* ask.release).toEqual({ connect: null, hasUpdate: false });
      expect(yield* Effect.flip(ask['Apps.Get']())).toMatchObject({
        why: 'Connect a Computer first.',
      });
      yield* ask.launcherChecksIn;
      const { release } = yield* releaseBuilt(OLD);
      const connect = {
        serverSha256: release.connect.server,
        ui: fileAt(release.connect.ui),
      };
      expect(yield* ask.release).toEqual({ connect, hasUpdate: false });
      yield* ask['Computers.Stop']({ computerId: MACBOOK });
      yield* ask['Computers.Remove']({ computerId: MACBOOK });
      yield* offer(NEW);
      expect(yield* ask.release).toEqual({ connect, hasUpdate: false });
      yield* offer(built('2', app('todos')));
      expect(yield* ask.release).toEqual({ connect, hasUpdate: true });
      yield* ask.rescue;
      expect((yield* ask.release).hasUpdate).toBe(false);
    }),
  ));

it('adds an App to one computer, which is told where its file is', () =>
  signedIn((ask) =>
    Effect.gen(function* () {
      const { release } = yield* releaseBuilt(OLD);
      expect(yield* ask.launcherChecksIn).toEqual({
        _tag: 'Run',
        launcherRevision: 1,
        connect: fileAt(release.connect.server),
      });
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      expect(yield* ask.connectChecksIn(release.connect.server)).toEqual({
        _tag: 'Run',
        apps: [
          {
            id: 'todos',
            state: 'Running',
            from: {
              _tag: 'Release',
              server: fileAt(release.apps[0]!.server),
            },
          },
        ],
        computers: [
          {
            computerId: MACBOOK,
            name: 'MacBook',
            apps: ['todos'],
            status: { _tag: 'Away' },
          },
        ],
      });
      expect((yield* ask['Computers.Get']()).computers).toMatchObject([
        {
          serverSha256: release.connect.server,
          status: { _tag: 'Offline', why: 'Starting' },
          apps: [{ id: 'todos', state: 'Running' }],
        },
      ]);
      expect(yield* ask['Apps.Get']()).toMatchObject({
        now: [{ id: 'todos', ui: fileAt(release.apps[0]!.ui) }],
        afterUpdate: [],
      });
    }),
  ));

it('tells each computer how to reach the others, until one is stopped or removed', () =>
  signedIn((ask) =>
    Effect.gen(function* () {
      const { release } = yield* releaseBuilt(OLD);
      const others = Effect.map(
        ask.connectChecksIn(release.connect.server),
        (answer) =>
          answer._tag === 'Run'
            ? answer.computers?.filter(({ computerId }) => computerId === MINI)
            : null,
      );
      yield* ask.launcherChecksIn;
      expect(yield* others).toEqual([]);
      yield* ask.miniChecksIn;
      yield* ask['Apps.Add']({ computerId: MINI, appId: 'todos' });
      const mini = { computerId: MINI, name: 'Mini', apps: ['todos'] };
      expect(yield* others).toEqual([{ ...mini, status: { _tag: 'Away' } }]);
      yield* ask.miniIsOnline(release.connect.server);
      expect(yield* others).toEqual([{ ...mini, status: AT_MINI }]);
      yield* ask['Apps.Stop']({ computerId: MINI, appId: 'todos' });
      yield* ask['Computers.Stop']({ computerId: MINI });
      expect(yield* others).toEqual([
        { ...mini, apps: [], status: { _tag: 'Away' } },
      ]);
      yield* ask['Computers.Remove']({ computerId: MINI });
      expect(yield* others).toEqual([]);
    }),
  ));

it('adds an App of a folder to one computer alone, with the same id each time', () =>
  signedIn((ask) =>
    Effect.gen(function* () {
      const { release } = yield* releaseBuilt(OLD);
      const checksIn = ask.connectChecksIn(release.connect.server);
      const add = ask['LocalApps.Add']({
        computerId: MACBOOK,
        folder: '/Users/ada/todos',
        app: {
          id: 'todos',
          name: 'My Todos',
          icon: 'list',
          description: 'To do',
        },
      });
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      const { appId } = yield* add;
      expect(appId).toMatch(/^todos-local-[a-z0-9]{4}$/);
      expect(yield* checksIn).toMatchObject({
        apps: [
          { id: 'todos', from: { _tag: 'Release' } },
          {
            id: appId,
            state: 'Running',
            from: { _tag: 'Folder', folder: '/Users/ada/todos' },
          },
        ],
      });
      expect((yield* ask['Computers.Get']()).computers[0]?.apps[1]).toEqual({
        id: appId,
        state: 'Running',
        local: {
          id: 'todos',
          name: 'My Todos',
          icon: 'list',
          description: 'To do',
          folder: '/Users/ada/todos',
        },
      });
      expect((yield* ask['Apps.Get']()).now.map(({ id }) => id)).toEqual([
        'todos',
      ]);
      yield* ask['Apps.Stop']({ computerId: MACBOOK, appId });
      expect(yield* checksIn).toMatchObject({
        apps: [{ state: 'Running' }, { id: appId, state: 'Stopped' }],
      });
      yield* ask['Apps.Remove']({ computerId: MACBOOK, appId });
      expect(yield* checksIn).toMatchObject({ apps: [{ id: 'todos' }] });
      expect(yield* add).toEqual({ appId });
    }),
  ));

it('changes nothing until an App is updated, and then only that App', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      const { release: old } = yield* releaseBuilt(OLD);
      const checksIn = ask.connectChecksIn(old.connect.server);
      const before = yield* checksIn;
      const next = built('2', app('todos', '2'), app('notes'));
      yield* offer(next);
      expect(yield* checksIn).toEqual(before);
      expect(yield* ask['Apps.Get']()).toMatchObject({
        now: [
          { id: 'notes' },
          { id: 'todos', update: { restarts: ['TODOS'] } },
        ],
        afterUpdate: [],
      });
      yield* ask['Apps.Update']({ appId: 'todos' });
      const { release } = yield* releaseBuilt(next);
      expect(yield* checksIn).toMatchObject({
        _tag: 'Run',
        apps: [{ from: { server: fileAt(release.apps[1]!.server) } }],
      });
      expect((yield* ask['Apps.Get']()).now[1]).not.toHaveProperty('update');
      expect((yield* ask['Release.Get']()).update).toEqual({
        changed: ['Connect'],
        restarts: ['Connect', 'TODOS'],
      });
    }),
  ));

it('adds an App as the newest, and keeps the one another computer has', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      const { release: old } = yield* releaseBuilt(OLD);
      const { release } = yield* releaseBuilt(NEW);
      const checksIn = ask.connectChecksIn(old.connect.server);
      yield* offer(NEW);
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      expect(yield* checksIn).toMatchObject({
        apps: [{ from: { server: fileAt(release.apps[1]!.server) } }],
      });
      yield* offer(built('1', app('todos', '3')));
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      expect(yield* checksIn).toMatchObject({
        apps: [{ from: { server: fileAt(release.apps[1]!.server) } }],
      });
      expect(
        yield* Effect.flip(
          ask['Apps.Add']({ computerId: MACBOOK, appId: 'nothing' }),
        ),
      ).toMatchObject({ why: 'There is no App called nothing.' });
    }),
  ));

it('offers an App made for a newer Connect only once Connect is updated', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      yield* offer(builtFor(2, '2', app('todos', '2'), app('notes')));
      expect(yield* ask['Apps.Get']()).toMatchObject({
        now: [{ id: 'todos', serverSha256: expect.any(String) }],
        afterUpdate: [{ id: 'notes' }],
      });
      expect(
        yield* Effect.flip(ask['Apps.Update']({ appId: 'todos' })),
      ).toMatchObject({ why: 'Update Connect first.' });
      expect(
        yield* Effect.flip(
          ask['Apps.Add']({ computerId: MACBOOK, appId: 'notes' }),
        ),
      ).toMatchObject({ why: 'Update Connect to add this App.' });
      yield* ask['Release.Update']();
      expect(yield* ask['Apps.Get']()).toMatchObject({
        now: [
          { id: 'notes' },
          { id: 'todos', update: { restarts: ['TODOS'] } },
        ],
        afterUpdate: [],
      });
    }),
  ));

it('says when Connect and each App were released, or their update was', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      const released = Effect.gen(function* () {
        const connect = yield* ask['Release.Get']();
        const { now } = yield* ask['Apps.Get']();
        return [connect, ...now].map(({ releasedAt }) =>
          Date.parse(releasedAt ?? ''),
        );
      });
      const before = yield* released;
      yield* Effect.promise(
        () => new Promise((resolve) => setTimeout(resolve, 5)),
      );
      yield* offer(built('1', app('todos', '2')));
      const [connect, todos] = yield* released;
      expect(connect).toBe(before[0]);
      expect(todos).toBeGreaterThan(before[1]!);
    }),
  ));

it('keeps running an App a release dropped', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      const without = built('2');
      yield* offer(without);
      yield* ask['Release.Update']();
      const { release } = yield* releaseBuilt(without);
      expect(yield* ask.connectChecksIn(release.connect.server)).toMatchObject({
        _tag: 'Run',
        apps: [{ id: 'todos' }],
      });
      expect(
        yield* Effect.flip(ask['Apps.Update']({ appId: 'todos' })),
      ).toMatchObject({ why: 'There is no App called todos.' });
    }),
  ));

it('updates Connect alone, and tells an older Connect server to update', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      const { release: before } = yield* releaseBuilt(OLD);
      const next = built('2', app('todos', '2'));
      yield* offer(next);
      yield* ask['Release.Update']();
      expect(yield* ask.connectChecksIn(before.connect.server)).toEqual({
        _tag: 'Update',
      });
      const { release } = yield* releaseBuilt(next);
      expect(yield* ask.connectChecksIn(release.connect.server)).toMatchObject({
        _tag: 'Run',
        apps: [{ from: { server: fileAt(before.apps[0]!.server) } }],
      });
      expect((yield* ask['Release.Get']()).update).toBeNull();
      expect((yield* ask['Apps.Get']()).now).toMatchObject([
        { id: 'todos', update: { restarts: ['TODOS'] } },
      ]);
    }),
  ));

const callAs = async (
  app: string | null,
  { path, call, origin }: { path: string; call: string; origin?: string },
) => {
  const cloud = freshCloud();
  await cloud.offer(OLD);
  const as = fakeSignIn('ada@kestack.test', MACBOOK, app);
  const answer = await cloudHandler({
    site: SITE,
    services: cloud.services,
    guardFor: (callers) => fakeGuard({ callers, as }),
  })(
    new Request(`${SITE}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/ndjson',
        authorization: 'Bearer signed-in',
        ...(origin === undefined ? {} : { origin }),
      },
      body: `${JSON.stringify({ _tag: 'Request', id: '1', tag: call, payload: null, headers: [] })}\n`,
    }),
  );
  return { answer, said: await answer.text() };
};

const COMPUTERS_GET = { path: forConnectUi.PATH, call: 'Computers.Get' };

it('lets the phone apps call, from a page of their own', async () => {
  const { answer, said } = await callAs('connect-phone', {
    ...COMPUTERS_GET,
    origin: 'capacitor://kestack-page.invalid',
  });
  expect(answer.headers.get('access-control-allow-origin')).toBe('*');
  expect(answer.headers.has('access-control-allow-credentials')).toBe(false);
  expect(said).toContain('"computers":[]');
});

it('lets in who signed in before apps were recorded', async () => {
  expect((await callAs(null, COMPUTERS_GET)).said).toContain('"computers":[]');
});

it('lets in no other app', async () => {
  expect((await callAs('hybrid-app', COMPUTERS_GET)).said).toContain(
    'Forbidden',
  );
  const asComputer = { path: forLauncher.PATH, call: 'Computer.CheckIn' };
  expect((await callAs('connect-phone', asComputer)).said).not.toContain(
    'launcherRevision',
  );
});
