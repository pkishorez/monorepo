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
import { app, built, freshCloud, SITE } from './fixture.ts';

const OLD = built('1', app('todos'));
const NEW = built('1', app('todos', '2'), app('notes'));

const MACBOOK = 'macbook';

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
  const handler = cloudHandler(fakeGuard.rpc({ as: ada }), cloud.services);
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
            server: fileAt(release.apps[0]!.server),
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

it('changes nothing until the User updates, and says what will change', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      expect((yield* ask['Release.Get']()).update).toBeNull();
      const { release } = yield* releaseBuilt(NEW);
      const checksIn = ask.connectChecksIn(release.connect.server);
      const before = yield* checksIn;
      yield* offer(NEW);
      expect(yield* checksIn).toEqual(before);
      expect((yield* ask['Release.Get']()).update).toEqual({
        changed: ['NOTES', 'TODOS'],
        restarts: ['TODOS'],
      });
      expect((yield* ask['Apps.Get']()).afterUpdate).toMatchObject([
        { id: 'notes' },
      ]);
      expect(
        yield* Effect.flip(
          ask['Apps.Add']({ computerId: MACBOOK, appId: 'notes' }),
        ),
      ).toMatchObject({ why: 'Update to add this App.' });
      yield* ask['Release.Update']();
      expect(yield* checksIn).toMatchObject({
        apps: [{ server: fileAt(release.apps[1]!.server) }],
      });
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'notes' });
      expect((yield* ask['Release.Get']()).update).toBeNull();
    }),
  ));

it('no longer runs an App a release dropped, and refuses one there never was', () =>
  signedIn((ask, offer) =>
    Effect.gen(function* () {
      yield* ask.launcherChecksIn;
      yield* ask['Apps.Add']({ computerId: MACBOOK, appId: 'todos' });
      const without = built('1');
      yield* offer(without);
      yield* ask['Release.Update']();
      const { release } = yield* releaseBuilt(without);
      expect(yield* ask.connectChecksIn(release.connect.server)).toEqual({
        _tag: 'Run',
        apps: [],
      });
      expect(
        yield* Effect.flip(
          ask['Apps.Add']({ computerId: MACBOOK, appId: 'nothing' }),
        ),
      ).toMatchObject({ why: 'There is no App called nothing.' });
    }),
  ));

it('gives the new Apps only to the new Connect, and tells an older one to update', () =>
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
        apps: [{ server: fileAt(release.apps[0]!.server) }],
      });
    }),
  ));
