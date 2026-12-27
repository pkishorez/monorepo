import { Effect, Exit, Ref } from 'effect';
import { describe, expect, it } from 'vitest';
import { connectOnFakeNet, echoApp, wanted } from './connect.ts';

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

describe('Apps.DeleteData', () => {
  it('deletes data left behind', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [], withData: ['old'] }, ({ ui, appsSeen }) =>
        Effect.gen(function* () {
          yield* appsSeen(({ leftBehind }) => leftBehind.includes('old'));
          yield* ui['Apps.DeleteData']({ appId: 'old' });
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
              yield* Effect.exit(ui['Apps.DeleteData']({ appId: 'echo' })),
            ).toMatchObject(Exit.fail({ _tag: 'Refused' }));
          }),
      ),
    ));
});
