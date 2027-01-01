import { Effect, Exit, Fiber, Option, Ref, Stream } from 'effect';
import { FetchHttpClient, HttpClient } from 'effect/http';
import { describe, expect, it } from 'vitest';
import type { AgentsSeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { AgentRecord } from '../services/assistant-data/contract/index.ts';
import {
  COMPUTER,
  connectOnFakeNet,
  echoApp,
  local,
  wanted,
} from './connect.ts';
import type { Started } from './connect.ts';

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
          });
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
          yield* ui['AppData.Delete']({ appId: 'old' });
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
  const seenIn = ({ ui }: Started) => ({
    all: (test: (seen: AgentsSeen) => boolean) =>
      ui['Agents.Watch']().pipe(
        Stream.filter(test),
        Stream.runHead,
        Effect.map(Option.getOrThrow),
        Effect.timeout('5 seconds'),
      ),
    one: (agentId: string, tag: string) =>
      ui['Agents.Watch']().pipe(
        Stream.map(({ agents }) =>
          agents.find((agent) => agent.agentId === agentId),
        ),
        Stream.filter((agent) => agent?.status?._tag === tag),
        Stream.runHead,
        Effect.map(Option.getOrThrow),
        Effect.timeout('5 seconds'),
      ),
  });
  const connect = (
    test: (
      started: Started & ReturnType<typeof seenIn>,
    ) => Effect.Effect<void, unknown, never>,
    agents: ReadonlyArray<AgentRecord> = [],
  ) =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [], agents }, (started) =>
        test({ ...started, ...seenIn(started) }),
      ),
    );

  const CLAUDE: AgentRecord = {
    agentId: 'claude',
    list: 'all',
    provider: 'claude',
    name: 'Mine',
    home: 'claude',
    addedAt: 0,
    removedAt: null,
  };

  it('are the Claude of this Computer at first, with how it is and what is left', () =>
    connect(({ all }) =>
      Effect.gen(function* () {
        const { agents } = yield* all(({ agents: [one] }) =>
          Boolean(one?.usage),
        );
        expect(agents).toMatchObject([
          {
            name: 'Claude',
            status: { _tag: 'Ready', account: 'ada@kestack.dev', plan: 'Max' },
            usage: { windows: [{ span: 'now', left: 85 }, { span: 'week' }] },
          },
        ]);
      }),
    ));

  it('are what the User made of them once Connect starts again', async () => {
    const names = (agents: ReadonlyArray<AgentRecord>, expected: string[]) =>
      connect(
        ({ all }) =>
          Effect.map(
            all(() => true),
            ({ agents }) =>
              expect(agents.map(({ name }) => name)).toEqual(expected),
          ),
        agents,
      );
    await names([CLAUDE], ['Mine']);
    await names([{ ...CLAUDE, removedAt: 5 }], []);
  });

  it('are added for a provider, and signed in to from Connect', () =>
    connect(({ ui, pressAgents, one }) =>
      Effect.gen(function* () {
        const add = (agentId: string, provider: string) =>
          ui['Agents.Add']({ agentId, provider });
        expect(yield* add('new', 'claude')).toEqual({ agentId: 'new' });
        expect(yield* one('new', 'SignedOut')).toMatchObject({
          name: 'Claude 2',
        });
        expect(yield* add('again', 'claude')).toEqual({ agentId: 'new' });
        yield* pressAgents('RefuseCodes');
        yield* ui['Agents.SignIn']({ agentId: 'new' });
        yield* ui['Agents.GiveCode']({ agentId: 'new', code: 'no' });
        expect((yield* one('new', 'SignedOut'))?.signIn).toMatchObject({
          _tag: 'Failed',
        });
        yield* pressAgents('AcceptCodes');
        yield* ui['Agents.SignIn']({ agentId: 'new' });
        yield* ui['Agents.GiveCode']({ agentId: 'new', code: 'yes' });
        expect((yield* one('new', 'Ready'))?.signIn).toBeNull();
      }),
    ));

  it('are signed in to on the page of their provider, and come back as they were', () =>
    connect(({ ui, pressAgents, one }) =>
      Effect.gen(function* () {
        yield* ui['Agents.Add']({ agentId: 'gpt', provider: 'openai' });
        yield* ui['Agents.SignIn']({ agentId: 'gpt' });
        expect((yield* one('gpt', 'SignedOut'))?.signIn).toMatchObject({
          _tag: 'Waiting',
          code: 'ABCD-12345',
          wantsCode: false,
        });
        yield* pressAgents('SignIn', {
          account: 'openai',
          email: 'ada@kestack.dev',
          plan: 'Plus',
        });
        expect(yield* one('gpt', 'Ready')).toMatchObject({
          name: 'ChatGPT',
          signIn: null,
        });
        yield* ui['Agents.Remove']({ agentId: 'gpt' });
        yield* ui['Agents.Remove']({ agentId: 'gpt' });
        expect(
          yield* ui['Agents.Add']({ agentId: 'other', provider: 'openai' }),
        ).toEqual({ agentId: 'gpt' });
        expect(yield* one('gpt', 'SignedOut')).toMatchObject({
          name: 'ChatGPT',
        });
      }),
    ));

  it('of any other provider take a key, which may be wrong', () =>
    connect(({ ui, pressAgents, one }) =>
      Effect.gen(function* () {
        const { providers } = yield* ui['Agents.Providers']();
        expect(providers.map(({ id }) => id)).toEqual([
          'deepseek',
          'groq',
          'mistral',
          'openrouter',
        ]);
        yield* ui['Agents.Add']({ agentId: 'groq', provider: 'groq' });
        const useKey = (key: string) =>
          ui['Agents.UseKey']({ agentId: 'groq', key });
        yield* pressAgents('RefuseCodes');
        expect(yield* Effect.flip(useKey('wrong'))).toMatchObject({
          why: expect.stringContaining('not accepted'),
        });
        yield* pressAgents('AcceptCodes');
        yield* useKey('right');
        expect(yield* one('groq', 'Ready')).toMatchObject({
          name: 'Groq',
          takesKey: true,
        });
      }),
    ));

  it('need a Claude Code, which Connect installs or has update itself', () =>
    connect(({ ui, pressAgents, one, all }) =>
      Effect.gen(function* () {
        yield* one('claude', 'Ready');
        yield* pressAgents('TakeClaudeCodeAway');
        yield* pressAgents('StopDownloads');
        yield* ui['Agents.Check']({ agentId: 'claude' });
        yield* one('claude', 'Missing');
        yield* ui['Agents.InstallClaudeCode']();
        yield* all(({ claudeCode }) => claudeCode?._tag === 'Installing');
        yield* all(({ claudeCode }) => claudeCode?._tag === 'Failed');
        yield* pressAgents('LetDownloads');
        yield* pressAgents('MakeClaudeCodeOld');
        yield* ui['Agents.Check']({ agentId: 'claude' });
        expect((yield* one('claude', 'Outdated'))?.status).toMatchObject({
          canUpdate: true,
        });
        yield* ui['Agents.UpdateClaudeCode']();
        yield* one('claude', 'Ready');
        expect((yield* all(() => true)).claudeCode).toBeNull();
      }),
    ));

  it('end a check once its agent is removed', () =>
    connect(({ ui, pressAgents }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldChecks');
        const checking = yield* Effect.forkChild(
          ui['Agents.Check']({ agentId: 'claude' }),
        );
        yield* Effect.sleep('50 millis');
        yield* ui['Agents.Remove']({ agentId: 'claude' });
        yield* Fiber.join(checking).pipe(Effect.timeout('2 seconds'));
      }),
    ));

  it('say why one cannot be added, and why a change was not kept', () =>
    connect(({ ui, pressData }) =>
      Effect.gen(function* () {
        expect(
          yield* Effect.flip(
            ui['Agents.Add']({ agentId: 'new', provider: 'nobody' }),
          ),
        ).toMatchObject({ why: 'Connect does not know this provider.' });
        yield* pressData('StopKeeping');
        expect(
          yield* Effect.flip(
            ui['Agents.Rename']({ agentId: 'claude', name: 'Mine' }),
          ),
        ).toMatchObject({ why: 'The disk of this Computer is full' });
      }),
    ));
});
