import { Deferred, Effect, Exit, Ref } from 'effect';
import { describe, expect, it } from 'vitest';
import type { NodeProgram } from '@kestack/cli-platform';
import {
  CONNECT,
  connectOnFakeNet,
  echoApp,
  followSetup,
  wanted,
} from './connect.ts';

const REPORTED = 'The table could not be opened';

const appPass = (program: NodeProgram) => program.env['APP_PASS'] ?? '';

const askSetup = (pass: string) =>
  Effect.flatMap(followSetup(CONNECT, pass), ({ first }) => first);

describe('Setup.Watch', () => {
  it('gives a started App server its port, key and data folder, and the App runs', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const passes = yield* Ref.make<ReadonlyArray<string>>([]);
        yield* connectOnFakeNet(
          {
            apps: [wanted('echo')],
            programs: {
              echo: (program) =>
                Effect.andThen(
                  Ref.update(passes, (all) => [...all, appPass(program)]),
                  echoApp(program),
                ),
            },
          },
          ({ appsSeen }) =>
            Effect.gen(function* () {
              const seen = yield* appsSeen(
                ({ apps }) => apps[0]?.status._tag === 'Running',
              );
              const [pass = ''] = yield* Ref.get(passes);
              const setup = yield* askSetup(pass);
              expect(setup).toMatchObject({
                port: 41000,
                dataFolder: '/data/echo',
              });
              expect(seen.apps[0]?.status).toEqual({
                _tag: 'Running',
                key: setup.key,
              });
            }),
        );
      }),
    ));

  it('sends the same key again to an App server that subscribes again', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const pass = yield* Deferred.make<string>();
        yield* connectOnFakeNet(
          {
            apps: [wanted('echo')],
            programs: {
              echo: (program) =>
                Effect.andThen(
                  Deferred.succeed(pass, appPass(program)),
                  echoApp(program),
                ),
            },
          },
          ({ appsSeen }) =>
            Effect.gen(function* () {
              yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Running');
              const given = yield* Deferred.await(pass);
              const first = yield* askSetup(given);
              const again = yield* askSetup(given);
              expect(again).toEqual(first);
            }),
        );
      }),
    ));

  it('refuses a pass that starts no App here', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [wanted('echo')] }, ({ appsSeen }) =>
        Effect.gen(function* () {
          yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Running');
          for (const pass of ['nonsense', 'notes.1.abc', 'echo.1.forged'])
            expect(yield* Effect.exit(askSetup(pass))).toMatchObject(
              Exit.fail({ _tag: 'Refused' }),
            );
        }),
      ),
    ));

  it('refuses the pass of an earlier start once the App started again', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const passes = yield* Ref.make<ReadonlyArray<string>>([]);
        yield* connectOnFakeNet(
          {
            apps: [wanted('echo')],
            programs: {
              echo: (program) =>
                Effect.andThen(
                  Ref.update(passes, (all) => [...all, appPass(program)]),
                  echoApp(program),
                ),
            },
          },
          ({ appsSeen, press }) =>
            Effect.gen(function* () {
              yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Running');
              yield* press('Crash', { name: 'echo' });
              yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Crashed');
              yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Running');
              const [earlier = '', now = ''] = yield* Ref.get(passes);
              expect(earlier).not.toBe(now);
              expect(yield* Effect.exit(askSetup(earlier))).toMatchObject(
                Exit.fail({ _tag: 'Refused' }),
              );
            }),
        );
      }),
    ));
});

describe('Crash.Report', () => {
  it('says why an App server stopped, in its own words', () =>
    Effect.runPromise(
      connectOnFakeNet(
        {
          apps: [wanted('echo')],
          programs: {
            echo: (program) =>
              Effect.gen(function* () {
                const { first, rpc } = yield* followSetup(
                  CONNECT,
                  appPass(program),
                );
                yield* first;
                yield* rpc['Crash.Report']({
                  pass: appPass(program),
                  why: REPORTED,
                });
                return yield* Effect.fail('it gave up');
              }),
          },
        },
        ({ appsSeen }) =>
          Effect.gen(function* () {
            const seen = yield* appsSeen(
              ({ apps }) => apps[0]?.status._tag === 'Crashed',
            );
            expect(seen.apps[0]?.status).toEqual({
              _tag: 'Crashed',
              why: REPORTED,
            });
          }),
      ),
    ));

  it('refuses a report with a pass that starts no App here', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [] }, () =>
        Effect.gen(function* () {
          const { rpc } = yield* followSetup(CONNECT, 'echo.1.forged');
          expect(
            yield* Effect.exit(
              rpc['Crash.Report']({ pass: 'echo.1.forged', why: 'x' }),
            ),
          ).toMatchObject(Exit.fail({ _tag: 'Refused' }));
        }),
      ),
    ));
});
