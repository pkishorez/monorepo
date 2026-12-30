import { Cause, Effect, Exit, Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '../../../core/index.ts';
import { FakeWorld, Scene, Step } from '../../index.ts';
import type { Reopens } from '../../types.ts';
import { AccountLive, accounts } from '../app.ts';
import { DeviceLive, RoutedApp, scenes, world } from './app.tsx';

const NICKNAME =
  'the-user-opens-the-app-as-ada/is-signed-in/account/picks-a-nickname';

const headless = (url: string, id: string, timeout = 200, on = world) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(RoutedApp, on, { url });
        return yield* Scene.play(stage, id, { timeout });
      }),
    ),
  );

describe('a routed app', () => {
  it("plays on the Router's page, its Child below it", async () => {
    const report = await headless('/', NICKNAME);
    expect(report.ok).toBe(true);
    expect(report.scenes.map(({ expect }) => expect)).toEqual([
      'held',
      'held',
      'held',
    ]);
  });

  it('goes on into the Actor of each Route a Scene moves to', async () => {
    const report = await headless(
      '/',
      'the-user-walks-in/goes-to-the-oak-desk/Desk/chooses-the-top-drawer/Drawer/pulls-it-open',
    );
    expect(report.failure).toBeNull();
    expect(report.scenes.at(-1)?.expect).toBe('held');
  });

  it('reports the real Address of the Instance a step failed at', async () => {
    const device = Scene.for(DeviceLive);
    const account = Scene.for(AccountLive);
    const refusing = FakeWorld.make([accounts], {
      scenes: [
        device.opens('opens', {
          steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
          next: [
            device.child('account', [
              account('clears its nickname', {
                steps: [account.send({ _tag: 'Nicknamed', nickname: '' })],
              }),
            ]),
          ],
        }),
      ],
    });
    const report = await headless(
      '/',
      'opens/account/clears-its-nickname',
      200,
      refusing,
    );
    expect(report.failure).toMatchObject({
      scene: 'opens/account/clears-its-nickname',
      step: 0,
    });
    expect(report.failure?.address).toMatch(
      /^Router\/app\/Device\[.+\]\/SignedIn:account$/,
    );
  });

  it('fails when no Instance of the opening is in the app', async () => {
    const report = await headless(
      '/about',
      'the-user-opens-the-app-as-ada',
      50,
    );
    expect(report.failure).toEqual({
      scene: 'the-user-opens-the-app-as-ada',
      step: null,
      reason:
        'expect did not hold within 50ms: No Device in the app: Router holds no Instance of it',
      address: 'Router',
    });
  });

  it('says a url needs a routed app', () =>
    expect(() =>
      Effect.runSync(
        Effect.scoped(
          Scene.headless(scenes[0]!.actor, world as never, { url: '/' }),
        ),
      ),
    ).toThrow('Device is not routed, so it has no url'));

  it('plays on the app in a browser, from the Router down', async () => {
    let runtime: Runtime<any> | undefined;
    let scope: Scope.Closeable | undefined;
    const app: Reopens = {
      draw: () => {},
      reopen: async ({ before, provide, running }) => {
        await runtime?.dispose();
        if (scope) await Effect.runPromise(Scope.close(scope, Exit.void));
        scope = Effect.runSync(Scope.make());
        const context = await Effect.runPromise(
          Layer.buildWithScope(
            provide ? Layer.provide(world.layer, provide) : world.layer,
            scope,
          ),
        );
        const ran = before ? await Effect.runPromiseExit(before) : Exit.void;
        runtime = Runtime.make(RoutedApp.actor, {
          input: RoutedApp.startAt('/'),
          layer: Layer.succeedContext(context),
          running: false,
        } as never);
        if (running !== false) await runtime.start();
        if (Exit.isFailure(ran)) throw Cause.squash(ran.cause);
        return runtime;
      },
    };
    const report = await Effect.runPromise(
      Scene.play(Scene.stage(app, world), NICKNAME),
    );
    expect(report.ok).toBe(true);
    expect(runtime!.snapshot.root.actor).toBe('Router');
    await runtime?.dispose();
    if (scope) await Effect.runPromise(Scope.close(scope, Exit.void));
  });
});
