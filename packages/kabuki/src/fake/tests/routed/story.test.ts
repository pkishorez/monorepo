import { Cause, Effect, Exit, Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '../../../core/index.ts';
import { FakeWorld, Story } from '../../index.ts';
import type { Reopens } from '../../types.ts';
import { AccountLive, accounts } from '../app.ts';
import { DeviceLive, RoutedApp, stories, world } from './app.tsx';

/*
 * Stories of a routed app: the Router is the root, and an opening plays on
 * the first Instance down from it whose Actor is the opening's, the Device
 * page, headless from a URL and on an app as a browser runs it.
 */

const NICKNAME =
  'the-user-opens-the-app-as-ada/is-signed-in/account/picks-a-nickname';

const headless = (url: string, id: string, timeout = 200, on = world) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const stage = yield* Story.headless(RoutedApp, on, { url });
        return yield* Story.play(stage, id, { timeout });
      }),
    ),
  );

describe('a routed app', () => {
  it("plays on the Router's page, its Child below it", async () => {
    const report = await headless('/', NICKNAME);
    expect(report.ok).toBe(true);
    expect(report.stories.map(({ expect }) => expect)).toEqual([
      'held',
      'held',
      'held',
    ]);
  });

  it('reports the real Address of the Instance a step failed at', async () => {
    const device = Story.for(DeviceLive);
    const account = Story.for(AccountLive);
    const refusing = FakeWorld.make([accounts], {
      stories: [
        device('opens', {
          steps: [Story.control('accounts', 'SignInAs', { name: 'Ada' })],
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
      story: 'opens/account/clears-its-nickname',
      step: 0,
    });
    expect(report.failure?.address).toMatch(
      /^Router\/page#1\/.+\/SignedIn:account#1$/,
    );
  });

  it('fails when no Instance of the opening is in the app', async () => {
    const report = await headless(
      '/about',
      'the-user-opens-the-app-as-ada',
      50,
    );
    expect(report.failure).toEqual({
      story: 'the-user-opens-the-app-as-ada',
      step: null,
      reason:
        'expect did not hold within 50ms: No Device in the app: Router holds no Instance of it',
      address: 'Router',
    });
  });

  it("starts where the world's url says, unless told", async () => {
    const atAbout = FakeWorld.make([accounts], { stories, url: '/about' });
    const play = (options: { readonly url?: string }) =>
      Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const stage = yield* Story.headless(RoutedApp, atAbout, options);
            return yield* Story.play(stage, 'the-user-opens-the-app-as-ada', {
              timeout: 50,
            });
          }),
        ),
      );
    expect((await play({})).failure?.reason).toContain('No Device in the app');
    expect((await play({ url: '/' })).ok).toBe(true);
  });

  it("opens the app in a browser at the world's url", async () => {
    const urls: Array<string | undefined> = [];
    const app: Reopens = {
      reopen: async ({ url }) => {
        urls.push(url);
        throw new Error('not opened');
      },
    };
    const atRoot = FakeWorld.make([accounts], { stories, url: '/' });
    await Effect.runPromise(
      Story.play(Story.stage(app, atRoot), 'the-user-opens-the-app-as-ada'),
    );
    await Effect.runPromise(
      Story.play(Story.stage(app, world), 'the-user-opens-the-app-as-ada'),
    );
    expect(urls).toEqual(['/', undefined]);
  });

  it('says a url needs a routed app', () =>
    expect(() =>
      Effect.runSync(
        Effect.scoped(
          Story.headless(stories[0]!.actor, world as never, { url: '/' }),
        ),
      ),
    ).toThrow('Device is not routed, so it has no url'));

  it('plays on the app in a browser, from the Router down', async () => {
    let runtime: Runtime<any> | undefined;
    let scope: Scope.Closeable | undefined;
    const app: Reopens = {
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
      Story.play(Story.stage(app, world), NICKNAME),
    );
    expect(report.ok).toBe(true);
    expect(runtime!.snapshot.root.actor).toBe('Router');
    await runtime?.dispose();
    if (scope) await Effect.runPromise(Scope.close(scope, Exit.void));
  });
});
