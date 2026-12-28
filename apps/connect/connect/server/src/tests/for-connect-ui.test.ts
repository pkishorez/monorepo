import { Effect, Exit, Ref } from 'effect';
import { FetchHttpClient, HttpClient } from 'effect/http';
import { describe, expect, it } from 'vitest';
import {
  COMPUTER,
  connectOnFakeNet,
  echoApp,
  local,
  wanted,
} from './connect.ts';

const fetchFrom = (path: string) =>
  HttpClient.get(`http://${COMPUTER}${path}`).pipe(
    Effect.flatMap(({ text }) => text),
    Effect.provide(FetchHttpClient.layer),
  );

describe('Apps.Watch', () => {
  it('shows each wanted App as it starts, and the data left behind', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [wanted('echo')], withData: ['echo', 'old'] },
        ({ appsSeen }) =>
          Effect.gen(function* () {
            const seen = yield* appsSeen(
              ({ apps }) => apps[0]?.status._tag === 'Running',
            );
            expect(seen).toMatchObject({
              apps: [{ id: 'echo', serverSha256: 'aaaa' }],
              leftBehind: ['old'],
            });
          }),
      ),
    ));

  it('shows an App that keeps crashing, and why', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [wanted('broken')], programs: {} },
        ({ appsSeen }) =>
          Effect.gen(function* () {
            const seen = yield* appsSeen(
              ({ apps }) => apps[0]?.status._tag === 'Crashed',
            );
            expect(seen.apps[0]?.status).toMatchObject({
              why: expect.stringContaining('there is no such program here'),
            });
          }),
      ),
    ));
});

describe('Cloud.Check', () => {
  it('runs an App Cloud wants now, at once', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, ({ ui, wanted: wantedNow, appsSeen }) =>
        Effect.gen(function* () {
          yield* appsSeen(() => true);
          yield* Ref.set(wantedNow, [wanted('echo')]);
          yield* ui['Cloud.Check']();
          yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Running');
        }),
      ),
    ));

  it('stops an App, runs it again, and removes it, as Cloud says', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [wanted('echo')] },
        ({ ui, wanted: wantedNow, appsSeen }) =>
          Effect.gen(function* () {
            const say = (apps: ReadonlyArray<ReturnType<typeof wanted>>) =>
              Effect.andThen(Ref.set(wantedNow, apps), ui['Cloud.Check']());
            const becomes = (status: string) =>
              appsSeen(({ apps }) => apps[0]?.status._tag === status);
            yield* becomes('Running');
            yield* say([wanted('echo', 'aaaa', 'Stopped')]);
            yield* becomes('Stopped');
            yield* say([wanted('echo')]);
            yield* becomes('Running');
            yield* say([]);
            expect(yield* appsSeen(({ apps }) => apps.length === 0)).toEqual({
              apps: [],
              leftBehind: ['echo'],
            });
          }),
      ),
    ));
});

describe('an App slow to end', () => {
  it('never runs twice at once on the same data, when updated, stopped or started', async () => {
    const said: Array<string> = [];
    await Effect.runPromise(
      connectOnFakeNet(
        {
          apps: [wanted('echo')],
          programs: {
            echo: (program) =>
              Effect.andThen(
                Effect.acquireRelease(
                  Effect.sync(() => said.push('opened')),
                  () =>
                    Effect.andThen(
                      Effect.sleep('100 millis'),
                      Effect.sync(() => said.push('closed')),
                    ),
                ),
                echoApp(program),
              ),
          },
        },
        ({ ui, wanted: wantedNow, appsSeen }) =>
          Effect.gen(function* () {
            const say = (app: ReturnType<typeof wanted>) =>
              Effect.andThen(Ref.set(wantedNow, [app]), ui['Cloud.Check']());
            const runs = (server: string) =>
              appsSeen(
                ({ apps }) =>
                  apps[0]?.serverSha256 === server &&
                  apps[0].status._tag === 'Running',
              );
            yield* runs('aaaa');
            yield* say(wanted('echo', 'bbbb'));
            yield* runs('bbbb');
            yield* say(wanted('echo', 'bbbb', 'Stopped'));
            yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Stopped');
            yield* say(wanted('echo', 'bbbb'));
            yield* runs('bbbb');
          }),
      ),
    );
    expect(said.slice(0, 5)).toEqual([
      'opened',
      'closed',
      'opened',
      'closed',
      'opened',
    ]);
  });
});

describe('a Local App', () => {
  const HABITS = '/Users/ada/local-apps/habits';

  it('is found in its folder, and says what a folder misses', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, ({ ui }) =>
        Effect.gen(function* () {
          const home = yield* ui['Folders.Get']({ path: null });
          expect(home.path).toBe(home.home);
          const { folders } = yield* ui['Folders.Get']({
            path: '/Users/ada/local-apps',
          });
          expect(folders.map(({ kind }) => kind._tag)).toEqual([
            'Plain',
            'App',
            'Unready',
          ]);
          expect(
            yield* Effect.exit(ui['Folders.Get']({ path: '/gone' })),
          ).toMatchObject({ _tag: 'Failure' });
        }),
      ),
    ));

  it('is built, runs, and is built again when reloaded, while the old one stays', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [local('echo', HABITS)] },
        ({ ui, appsSeen, pressFolders }) =>
          Effect.gen(function* () {
            const first = yield* appsSeen(
              ({ apps }) => apps[0]?.status._tag === 'Running',
            );
            const [app] = first.apps;
            expect(app?.local).toMatchObject({
              folder: HABITS,
              buildsWith: 'pnpm run build',
              problem: null,
            });
            const at = (sha256: string) =>
              fetchFrom(`/local-apps/echo/${sha256}.mjs`);
            expect(yield* at(app?.local?.current?.uiSha256 ?? '')).toBe(
              'Habits 1, in the page',
            );
            expect(yield* at('abcd')).toBe('No such build here');

            yield* pressFolders('ChangeCode');
            yield* pressFolders('HoldBuilds');
            yield* ui['LocalApps.Reload']({ appId: 'echo' });
            const building = yield* appsSeen(
              ({ apps }) => apps[0]?.local?.building?.lines.length === 1,
            );
            expect(building.apps[0]?.status._tag).toBe('Running');
            yield* pressFolders('LetBuildsEnd');
            const second = yield* appsSeen(
              ({ apps }) =>
                apps[0]?.status._tag === 'Running' &&
                apps[0].serverSha256 !== app?.serverSha256,
            );
            expect(second.apps[0]?.local?.history).toHaveLength(2);
          }),
      ),
    ));

  it('keeps running when a build fails, and says why', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [local('echo', HABITS)] },
        ({ ui, appsSeen, pressFolders }) =>
          Effect.gen(function* () {
            yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Running');
            yield* pressFolders('BreakBuilds');
            yield* ui['LocalApps.Reload']({ appId: 'echo' });
            const failed = yield* appsSeen(
              ({ apps }) => (apps[0]?.local?.problem ?? null) !== null,
            );
            expect(failed.apps[0]).toMatchObject({
              status: { _tag: 'Running' },
              local: {
                building: null,
                problem: { why: 'pnpm run build failed (1)' },
              },
            });
          }),
      ),
    ));

  it('refuses to reload an App from a release', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [wanted('echo')] }, ({ ui, appsSeen }) =>
        Effect.gen(function* () {
          yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Running');
          const refused = yield* Effect.flip(
            ui['LocalApps.Reload']({ appId: 'echo' }),
          );
          expect(refused).toMatchObject({
            why: 'echo is not a Local App on this Computer',
          });
        }),
      ),
    ));
});

describe('AppData.Delete', () => {
  it('deletes data left behind', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [], withData: ['old'] }, ({ ui, appsSeen }) =>
        Effect.gen(function* () {
          yield* appsSeen(({ leftBehind }) => leftBehind.includes('old'));
          yield* ui['AppData.Delete']({ appId: 'old' });
          yield* appsSeen(({ leftBehind }) => leftBehind.length === 0);
        }),
      ),
    ));

  it('refuses to delete the data of an App still wanted', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [wanted('echo')], withData: ['echo'] },
        ({ ui, appsSeen }) =>
          Effect.gen(function* () {
            yield* appsSeen(({ apps }) => apps.length === 1);
            expect(
              yield* Effect.exit(ui['AppData.Delete']({ appId: 'echo' })),
            ).toMatchObject(Exit.fail({ _tag: 'Refused' }));
          }),
      ),
    ));
});
