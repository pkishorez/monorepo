import { Effect, Exit, Ref } from 'effect';
import { describe, expect, it } from 'vitest';
import { connectOnFakeNet, echoApp, NEEDS, wanted } from './connect.ts';

const NOTES = wanted('notes', '2.0.0');

const TOO_NEW = {
  ...NOTES,
  needs: { ...NEEDS, 'connect-server/for-app-server': '9.0' },
};

describe('Apps', () => {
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
              apps: [{ id: 'echo', version: '1.0.0' }],
              leftBehind: ['old'],
            });
          }),
      ),
    ));

  it('says an App needs a newer Connect, and never starts it', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [TOO_NEW] }, ({ appsSeen }) =>
        Effect.gen(function* () {
          const seen = yield* appsSeen(
            ({ apps }) => apps[0]?.status._tag === 'Outdated',
          );
          expect(seen.apps[0]?.status).toMatchObject({
            _tag: 'Outdated',
            why: expect.stringContaining('connect-server/for-app-server'),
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

describe('CheckWithCloud', () => {
  it('runs an App Cloud wants now, at once', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, ({ ui, wanted: wantedNow, appsSeen }) =>
        Effect.gen(function* () {
          yield* appsSeen(() => true);
          yield* Ref.set(wantedNow, [wanted('echo')]);
          yield* ui.CheckWithCloud();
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
              Effect.andThen(Ref.set(wantedNow, apps), ui.CheckWithCloud());
            const becomes = (status: string) =>
              appsSeen(({ apps }) => apps[0]?.status._tag === status);
            yield* becomes('Running');
            yield* say([wanted('echo', '1.0.0', 'Stopped')]);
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
              Effect.andThen(Ref.set(wantedNow, [app]), ui.CheckWithCloud());
            const runs = (version: string) =>
              appsSeen(
                ({ apps }) =>
                  apps[0]?.version === version &&
                  apps[0].status._tag === 'Running',
              );
            yield* runs('1.0.0');
            yield* say(wanted('echo', '2.0.0'));
            yield* runs('2.0.0');
            yield* say(wanted('echo', '2.0.0', 'Stopped'));
            yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Stopped');
            yield* say(wanted('echo', '2.0.0'));
            yield* runs('2.0.0');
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

describe('DeleteData', () => {
  it('deletes data left behind', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [], withData: ['old'] }, ({ ui, appsSeen }) =>
        Effect.gen(function* () {
          yield* appsSeen(({ leftBehind }) => leftBehind.includes('old'));
          yield* ui.DeleteData({ id: 'old' });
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
              yield* Effect.exit(ui.DeleteData({ id: 'echo' })),
            ).toMatchObject(Exit.fail({ _tag: 'Refused' }));
          }),
      ),
    ));
});
