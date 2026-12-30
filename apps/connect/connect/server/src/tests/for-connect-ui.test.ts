import { Effect, Exit, Fiber, Option, Ref, Stream } from 'effect';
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
          const home = yield* ui['Folders.Get']({
            path: null,
            lookingFor: 'Apps',
          });
          expect(home.path).toBe(home.home);
          const { folders } = yield* ui['Folders.Get']({
            path: '/Users/ada/local-apps',
            lookingFor: 'Apps',
          });
          expect(folders.map(({ kind }) => kind._tag)).toEqual([
            'Plain',
            'App',
            'Unready',
          ]);
          expect(
            yield* Effect.exit(
              ui['Folders.Get']({ path: '/gone', lookingFor: 'Apps' }),
            ),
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

describe('the agents', () => {
  const WORK = '/Users/ada/.claude-work';

  const USUAL = {
    list: 'all',
    name: 'Codex',
    home: '/Users/ada/.codex',
    model: null,
    effort: null,
    addedAt: 0,
    firstSince: null,
    removedAt: null,
  } as const;

  it('are the usual ones, each with how it is, and one more once its folder is chosen', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, ({ ui }) =>
        Effect.gen(function* () {
          const seen = (agents: number) =>
            ui['Agents.Watch']().pipe(
              Stream.filter(
                (now) =>
                  now.agents.length === agents &&
                  now.agents.every(({ isChecking }) => !isChecking),
              ),
              Stream.runHead,
              Effect.map(Option.getOrThrow),
              Effect.timeout('5 seconds'),
            );
          expect((yield* seen(2)).agents).toMatchObject([
            { name: 'Claude', isFirst: true, status: { _tag: 'Ready' } },
            { name: 'Codex', status: { _tag: 'NotInstalled' } },
          ]);
          const home = yield* ui['Folders.Get']({
            path: null,
            lookingFor: 'Agents',
          });
          expect(
            home.folders.filter(({ kind }) => kind._tag === 'Agent'),
          ).toHaveLength(3);
          yield* ui['Agents.Add']({
            agentId: 'work',
            name: 'Claude work',
            home: WORK,
          });
          expect((yield* seen(3)).agents[2]).toMatchObject({
            name: 'Claude work',
            home: WORK,
            status: { account: 'ada@work.kestack.dev' },
          });
          yield* ui['Agents.Change']({
            agentId: 'work',
            change: { isFirst: true, model: 'opus', effort: 'high' },
          });
          yield* ui['Agents.Remove']({ agentId: 'work' });
          expect((yield* seen(2)).agents[0]).toMatchObject({ isFirst: true });
          yield* ui['Agents.Restore']({ agentId: 'work' });
          expect((yield* seen(3)).agents[2]).toMatchObject({
            isFirst: true,
            model: 'opus',
            effort: 'high',
          });
        }),
      ),
    ));

  it('are what the User made of them once Connect starts again, the usual ones too', () =>
    Effect.runPromise(
      connectOnFakeNet(
        {
          apps: [],
          agents: [
            { ...USUAL, agentId: 'claude', kind: 'Claude', name: 'Mine' },
            { ...USUAL, agentId: 'codex', kind: 'Codex', removedAt: 5 },
          ],
        },
        ({ ui }) =>
          Effect.gen(function* () {
            const { agents } = yield* ui['Agents.Watch']().pipe(
              Stream.runHead,
              Effect.map(Option.getOrThrow),
            );
            expect(agents.map(({ name }) => name)).toEqual(['Mine']);
          }),
      ),
    ));

  it('are added with a folder of their own, and signed in to from Connect', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, ({ ui, pressAgents }) =>
        Effect.gen(function* () {
          const seen = (agentId: string, tag: string) =>
            ui['Agents.Watch']().pipe(
              Stream.map(({ agents }) =>
                agents.find((agent) => agent.agentId === agentId),
              ),
              Stream.filter((agent) => agent?.status?._tag === tag),
              Stream.runHead,
              Effect.map(Option.getOrThrow),
              Effect.timeout('5 seconds'),
            );
          const { agentId } = yield* ui['Agents.AddNew']({
            agentId: 'new',
            kind: 'Claude',
          });
          expect(yield* seen(agentId, 'SignedOut')).toMatchObject({
            name: 'Claude 2',
          });
          yield* pressAgents('RefuseCodes');
          yield* ui['Agents.SignIn']({ agentId });
          yield* ui['Agents.GiveCode']({ agentId, code: 'no' });
          expect((yield* seen(agentId, 'SignedOut'))?.signIn).toMatchObject({
            _tag: 'Failed',
          });
          yield* pressAgents('AcceptCodes');
          yield* ui['Agents.SignIn']({ agentId });
          yield* ui['Agents.GiveCode']({ agentId, code: 'yes' });
          expect((yield* seen(agentId, 'Ready'))?.signIn).toBeNull();
          yield* ui['Agents.AddNew']({ agentId: 'agy', kind: 'Antigravity' });
          expect(
            yield* Effect.flip(
              ui['Agents.AddNew']({ agentId: 'two', kind: 'Antigravity' }),
            ),
          ).toMatchObject({ why: expect.stringContaining('one account') });
          yield* ui['Agents.Remove']({ agentId: 'codex' });
          expect(
            yield* ui['Agents.AddNew']({ agentId: 'other', kind: 'Codex' }),
          ).toEqual({ agentId: 'codex' });
        }),
      ),
    ));

  it('end a check once its agent is removed', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, ({ ui, pressAgents }) =>
        Effect.gen(function* () {
          yield* pressAgents('HoldChecks');
          const checking = yield* Effect.forkChild(
            ui['Agents.Check']({ agentId: 'claude' }),
          );
          yield* Effect.sleep('50 millis');
          yield* ui['Agents.Remove']({ agentId: 'claude' });
          yield* Fiber.join(checking).pipe(Effect.timeout('2 seconds'));
        }),
      ),
    ));

  it('say why a folder cannot be one, and why a change was not kept', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, ({ ui, pressData }) =>
        Effect.gen(function* () {
          const why = (home: string) =>
            Effect.flip(
              ui['Agents.Add']({ agentId: 'new', name: 'New', home }),
            );
          expect(yield* why('/Users/ada/Music')).toMatchObject({
            why: expect.stringContaining('ever used this folder'),
          });
          expect(yield* why('/Users/ada/.claude')).toMatchObject({
            why: 'Claude already uses this folder.',
          });
          expect(
            yield* Effect.flip(
              ui['Agents.Change']({
                agentId: 'codex',
                change: { home: WORK },
              }),
            ),
          ).toMatchObject({
            why: 'This folder is Claude, and this agent Codex.',
          });
          yield* pressData('StopKeeping');
          expect(yield* why(WORK)).toMatchObject({
            why: 'The disk of this Computer is full',
          });
        }),
      ),
    ));
});
