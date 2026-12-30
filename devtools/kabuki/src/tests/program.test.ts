import {
  ConfigProvider,
  Context,
  Effect,
  Exit,
  Layer,
  Logger,
  Scope,
} from 'effect';
import { Runtime } from '@kestack/kabuki';
import { describe, expect, it } from 'vitest';
import {
  KabukiSession,
  dialSessions,
  programEnv,
  remoteKabukiSessionLayer,
} from '../devtools.ts';
import { connectRuntime } from '../program.ts';
import {
  devtools,
  firstWhere,
  freePort,
  namesOnceThere,
  run,
} from '../server/tests/serve.ts';
import { Diary } from '../services/kabuki-session/tests/diary.ts';

const INSTANCE = 'launcher-1.connect.main.shop';
const NAME = `launcher.${INSTANCE}`;

const connected = (env: Record<string, string>) =>
  Effect.gen(function* () {
    const runtime = yield* Runtime.scoped(Diary);
    yield* connectRuntime(runtime, { name: 'launcher' }).pipe(
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromEnv({ env }),
      ),
    );
    return runtime;
  });

const served = Effect.gen(function* () {
  const port = yield* Effect.promise(freePort);
  yield* devtools(port);
  const url = `http://127.0.0.1:${port}`;
  return {
    url,
    env: programEnv({ url, instance: INSTANCE, token: null }),
    sessions: yield* dialSessions(url),
  };
});

const loggedBy = <A, E, R>(effect: Effect.Effect<A, E, R>) => {
  const said: Array<string> = [];
  return Effect.as(
    Effect.provide(
      effect,
      Logger.layer([
        Logger.make(({ logLevel, message }) => {
          said.push(`${logLevel} ${String(message)}`);
        }),
      ]),
    ),
    said,
  );
};

describe('a program connected to DevTools', () => {
  it('is a Kabuki Session named for its Instance: its Actors are read, sent to and started over', () =>
    run(
      Effect.gen(function* () {
        const { url, env, sessions } = yield* served;
        yield* connected(env);
        expect(yield* namesOnceThere(sessions, 1)).toEqual([NAME]);
        expect((yield* sessions.list())[0]).toMatchObject({
          name: NAME,
          app: 'launcher',
          kind: 'Program',
          isOnFakes: false,
          url: '',
        });

        const session = Context.get(
          yield* Layer.build(remoteKabukiSessionLayer(url, NAME)),
          KabukiSession,
        );
        yield* session.send({
          to: 'Diary',
          message: {
            _tag: 'Wrote',
            note: { at: new Date(9).toISOString(), text: 'first' },
          },
        });
        expect((yield* session.look({ address: 'Diary' })).model).toEqual({
          notes: [{ at: new Date(9).toISOString(), text: 'first' }],
        });
        yield* session.startOver();
        expect((yield* session.look({ address: 'Diary' })).model).toEqual({
          notes: [],
        });
        const outline = yield* firstWhere(session.outline(), () => true);
        expect(outline).toMatchObject({ address: 'Diary', drawn: false });
        expect(yield* session.scenes()).toEqual([]);
        expect(yield* session.evaluate({ code: 'return 40 + 2' })).toEqual({
          value: 42,
        });
        expect(yield* Effect.flip(session.play({ id: 'opens' }))).toMatchObject(
          { reason: 'A program runs no FakeWorld' },
        );
      }),
    ));

  it('is Reconnecting as soon as it ends', () =>
    run(
      Effect.gen(function* () {
        const { env, sessions } = yield* served;
        const scope = yield* Scope.make();
        yield* Scope.provide(connected(env), scope);
        yield* namesOnceThere(sessions, 1);
        yield* Scope.close(scope, Exit.void);
        const [left] = yield* firstWhere(
          sessions.watch(),
          (list) => list[0]?.status === 'Reconnecting',
        );
        expect(left?.name).toBe(NAME);
      }),
    ));

  it('takes its name over from a run of it that has not ended yet', () =>
    run(
      Effect.gen(function* () {
        const { url, env, sessions } = yield* served;
        yield* connected(env);
        yield* namesOnceThere(sessions, 1);
        const next = yield* connected(env);
        next.root.send({
          _tag: 'Wrote',
          note: { at: new Date(9), text: 'the new run' },
        });
        const session = Context.get(
          yield* Layer.build(remoteKabukiSessionLayer(url, NAME)),
          KabukiSession,
        );
        const until: Effect.Effect<unknown> = session
          .look({ address: 'Diary' })
          .pipe(
            Effect.map(({ model }) => JSON.stringify(model)),
            Effect.catch(() => Effect.succeed('')),
            Effect.flatMap((model) =>
              model.includes('the new run')
                ? Effect.void
                : Effect.flatMap(Effect.sleep('20 millis'), () => until),
            ),
          );
        yield* until;
        expect(yield* namesOnceThere(sessions, 1)).toEqual([NAME]);
      }),
    ));

  it('does nothing without the env, and says nothing', () =>
    run(
      Effect.gen(function* () {
        const { sessions } = yield* served;
        expect(yield* loggedBy(connected({}))).toEqual([]);
        yield* Effect.sleep('100 millis');
        expect(yield* sessions.list()).toEqual([]);
      }),
    ));

  it('runs on when the env is wrong, and says which variable', () =>
    run(
      Effect.gen(function* () {
        const said = yield* loggedBy(
          connected({ KABUKI_DEVTOOLS_URL: 'http://127.0.0.1:14400' }),
        );
        expect(said).toHaveLength(1);
        expect(said[0]).toContain('Not connected to Kabuki DevTools.');
        expect(said[0]).toContain('KABUKI_DEVTOOLS_INSTANCE');
      }),
    ));
});
