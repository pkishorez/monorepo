import { Effect, Exit, Ref } from 'effect';
import { describe, expect, it } from 'vitest';
import { connectOnFakeNet, NEEDS, wanted } from './connect.ts';

const NOTES = wanted('notes', '2.0.0');

const TOO_NEW = {
  ...NOTES,
  manifest: {
    ...NOTES.manifest,
    needs: { ...NEEDS, 'connect-server/for-app-server': '9.0' },
  },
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
