import {
  Cause,
  Context,
  Effect,
  Exit,
  Layer,
  Option,
  Schema,
  Scope,
  Stream,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '../../core/index.ts';
import { FakeWorld, Scene } from '../index.ts';
import type { Opening, Reopens, Report, World } from '../types.ts';
import {
  Accounts,
  DeviceLive,
  account,
  accountScenes,
  accounts,
  computer,
  device,
  remembered,
  scenes,
  worldOf,
} from './app.ts';

const run = <A>(effect: Effect.Effect<A, string, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const ROOT = 'the-user-opens-the-app';
const ADA = `${ROOT}/signs-in-as-ada`;

const play = (openings: ReadonlyArray<Opening>, id: string, timeout = 200) =>
  run(
    Effect.gen(function* () {
      const stage = yield* Scene.headless(DeviceLive, worldOf(openings));
      return yield* Scene.play(stage, id, { timeout });
    }),
  );

const inState = (runtime: Runtime<any>, tag: string) =>
  Stream.unwrap(Effect.map(runtime.changes, Stream.fromQueue)).pipe(
    Stream.filter(({ root }) => root._tag === tag),
    Stream.runHead,
  );

const failedIn = (report: Report) =>
  report.scenes.find(({ id }) => id === report.failure?.scene);

describe('Scene.list', () => {
  it('lists every Scene depth first, each with its id, parent and Actor', () => {
    expect(Scene.list(worldOf())).toEqual([
      {
        id: ROOT,
        name: 'The user opens the app',
        depth: 0,
        parent: null,
        actor: 'Device',
        kind: 'app',
      },
      {
        id: `${ROOT}/has-never-signed-in`,
        name: 'has never signed in',
        depth: 1,
        parent: ROOT,
        actor: 'Device',
        kind: 'app',
      },
      {
        id: ADA,
        name: 'signs in as Ada',
        depth: 1,
        parent: ROOT,
        actor: 'Device',
        kind: 'app',
      },
      {
        id: `${ADA}/account/picks-a-nickname`,
        name: 'picks a nickname',
        depth: 2,
        parent: ADA,
        actor: 'Account',
        kind: 'app',
      },
      {
        id: `${ADA}/adds-a-mac`,
        name: 'adds a Mac',
        depth: 2,
        parent: ADA,
        actor: 'Device',
        kind: 'app',
      },
      {
        id: `${ADA}/adds-a-mac/computers:mac/locks-it`,
        name: 'locks it',
        depth: 3,
        parent: `${ADA}/adds-a-mac`,
        actor: 'Computer',
        kind: 'app',
      },
      {
        id: 'ada-opens-the-app',
        name: 'Ada opens the app',
        depth: 0,
        parent: null,
        actor: 'Device',
        kind: 'app',
      },
      {
        id: 'ada-opens-the-app/sees-her-account',
        name: 'sees her account',
        depth: 1,
        parent: 'ada-opens-the-app',
        actor: 'Device',
        kind: 'app',
      },
    ]);
  });

  it('makes each name a slug', () => {
    const [root] = Scene.list({
      scenes: [device.opens('Chooses Google, and Google fails — café!')],
    });
    expect(root?.id).toBe('chooses-google-and-google-fails-cafe');
  });

  it('throws when two siblings share an id, a Child its slot, or two openings one', () => {
    const one = (next: Opening['next']) => [device.opens('opens', { next })];
    expect(() =>
      Scene.list({ scenes: one([device('signs in'), device('Signs in!')]) }),
    ).toThrow('two Scenes under opens with the id opens/signs-in');
    expect(() =>
      Scene.list({
        scenes: one([
          device.child('account', accountScenes),
          device.child('account', accountScenes),
        ]),
      }),
    ).toThrow('two Scenes under opens with the id opens/account');
    expect(() =>
      Scene.list({
        scenes: one([
          device.child('account', [account('renames'), account('Renames.')]),
        ]),
      }),
    ).toThrow('two Scenes under opens/account with the id');
    expect(() =>
      Scene.list({ scenes: [device.opens('opens'), device.opens('Opens')] }),
    ).toThrow('two Scenes are openings with the id opens');
    expect(() => worldOf(one([device('a'), device('A')]))).toThrow(
      'with the id opens/a',
    );
  });

  it('throws when an opening is not written with scene.opens, or one is below the top', () => {
    expect(() => worldOf([device('opens') as never])).toThrow(
      'Scene: "opens" is an opening, so it is written with scene.opens',
    );
    expect(() =>
      worldOf([device.opens('opens', { next: [device.opens('again')] })]),
    ).toThrow(
      'Scene: "again" is written with scene.opens, so it goes at the top of the list FakeWorld.make takes, not under opens',
    );
    expect(() =>
      worldOf([
        device.opens('opens', {
          next: [device.child('account', [account.opens('renames')])],
        }),
      ]),
    ).toThrow('Scene: "renames" is written with scene.opens');
  });
});

describe("A play's world", () => {
  it('is built anew for each play, told it is Playing, so nothing remembered is loaded', () =>
    run(
      Effect.gen(function* () {
        remembered.builds = [];
        remembered.last = { checked: true, user: 'Grace' };
        const world = worldOf();

        yield* Effect.scoped(
          Effect.gen(function* () {
            const context = yield* Layer.build(world.layer);
            expect(
              yield* Stream.runHead(Context.get(context, Accounts).changes),
            ).toEqual(Option.some({ checked: true, user: 'Grace' }));
          }),
        );

        const stage = yield* Scene.headless(DeviceLive, world);
        const signedIn = yield* Scene.play(stage, ADA);
        expect(signedIn.ok).toBe(true);
        expect(remembered.last).toEqual({ checked: true, user: 'Ada' });
        const opened = yield* Scene.play(stage, ROOT);
        expect(opened.ok).toBe(true);
        const [now] = Option.getOrThrow(yield* Stream.runHead(world.fakes));
        expect(now?.value).toEqual({ checked: false, user: null });
        expect(remembered.builds).toEqual([
          { playing: false },
          { playing: true },
          { playing: true },
        ]);
      }),
    ));
});

describe('Scene.play', () => {
  it('plays the path to a Scene through a Child and an each Child', async () => {
    const report = await play(
      scenes,
      `${ADA}/adds-a-mac/computers:mac/locks-it`,
    );
    expect(report).toEqual({
      id: `${ADA}/adds-a-mac/computers:mac/locks-it`,
      kind: 'app',
      ok: true,
      failure: null,
      scenes: [
        {
          id: ROOT,
          name: 'The user opens the app',
          kind: 'app',
          steps: [],
          expect: 'held',
        },
        {
          id: ADA,
          name: 'signs in as Ada',
          kind: 'app',
          steps: [{ label: 'accounts: SignInAs', ok: true }],
          expect: 'held',
        },
        {
          id: `${ADA}/adds-a-mac`,
          name: 'adds a Mac',
          kind: 'app',
          steps: [{ label: 'send Added to Device', ok: true }],
          expect: 'held',
        },
        {
          id: `${ADA}/adds-a-mac/computers:mac/locks-it`,
          name: 'locks it',
          kind: 'app',
          steps: [{ label: 'send Locked to Computer', ok: true }],
          expect: 'held',
        },
      ],
    });
  });

  it("plays a Child's Scenes on its Instance", async () => {
    const report = await play(scenes, `${ADA}/account/picks-a-nickname`);
    expect(report.ok).toBe(true);
    expect(report.scenes.map(({ id }) => id)).toEqual([
      ROOT,
      ADA,
      `${ADA}/account/picks-a-nickname`,
    ]);
  });

  it('opens the app anew each time, and leaves it to drive', () =>
    run(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(DeviceLive, worldOf());
        expect((yield* Scene.play(stage, `${ADA}/adds-a-mac`)).ok).toBe(true);
        expect((yield* Scene.play(stage, ROOT)).ok).toBe(true);

        const runtime = yield* stage.open(Effect.void);
        expect(runtime.running).toBe(false);
        expect(runtime.snapshot.root).toMatchObject({
          _tag: 'Checking',
          model: { computers: [] },
        });
        yield* Effect.promise(() => runtime.start());
        yield* stage.world.control('accounts', 'EndSignIn', {});
        yield* inState(runtime, 'SignedOut');

        const next = yield* stage.open(
          stage.world
            .control('accounts', 'SignInAs', { name: 'Ada' })
            .pipe(Effect.asVoid),
        );
        expect(runtime.running).toBe(false);
        yield* Effect.promise(() => next.start());
        yield* inState(next, 'SignedIn');
        expect(
          yield* Effect.flip(stage.open(Effect.fail('no'))).pipe(Effect.orDie),
        ).toBe('no');
      }),
    ));

  it("runs an opening's controls before the app starts, and checks its expect once the app has settled", async () => {
    const report = await play(scenes, 'ada-opens-the-app/sees-her-account');
    expect(report).toEqual({
      id: 'ada-opens-the-app/sees-her-account',
      kind: 'app',
      ok: true,
      failure: null,
      scenes: [
        {
          id: 'ada-opens-the-app',
          name: 'Ada opens the app',
          kind: 'app',
          steps: [{ label: 'accounts: SignInAs', ok: true }],
          expect: 'held',
        },
        {
          id: 'ada-opens-the-app/sees-her-account',
          name: 'sees her account',
          kind: 'app',
          steps: [],
          expect: 'held',
        },
      ],
    });
  });

  it("checks the world beside the Instance, again as a Fake's state changes", async () => {
    const Signed = Schema.Struct({ user: Schema.NullOr(Schema.String) });
    const userIn = (world: World) =>
      Schema.decodeUnknownSync(Signed)(world.accounts).user;
    const seen = Scene.for(DeviceLive);
    const opening = seen.opens('the user opens the app', {
      next: [
        seen('signs in as Grace', {
          steps: [Scene.control('accounts', 'SignInAs', { name: 'Grace' })],
          expect: (_, world) => userIn(world) === 'Grace',
        }),
        seen('never sees Grace', {
          expect: (_, world) => userIn(world) === 'Grace',
        }),
      ],
    });
    const signedIn = await play(
      [opening],
      'the-user-opens-the-app/signs-in-as-grace',
    );
    expect(signedIn.ok).toBe(true);
    const never = await play(
      [opening],
      'the-user-opens-the-app/never-sees-grace',
    );
    expect(never.failure?.reason).toMatch(/^expect did not hold within/);
  });

  it('never sees a State the app only passes through, at an opening or after a control', async () => {
    const opening = await play(
      [
        device.opens('opens as Ada', {
          steps: [Scene.control('accounts', 'SignInAs', { name: 'Ada' })],
          expect: (one) => one._tag === 'Checking',
        }),
      ],
      'opens-as-ada',
      50,
    );
    expect(opening.failure).toEqual({
      scene: 'opens-as-ada',
      step: null,
      reason: 'expect did not hold within 50ms: Device is in SignedIn',
      address: 'Device',
    });

    const after = await play(
      [
        device.opens('opens', {
          next: [
            device('signs in', {
              steps: [Scene.control('accounts', 'SignInAs', { name: 'Ada' })],
              expect: (one) => one._tag === 'Checking',
            }),
          ],
        }),
      ],
      'opens/signs-in',
      50,
    );
    expect(after.failure?.reason).toBe(
      'expect did not hold within 50ms: Device is in SignedIn',
    );

    expect((await play(scenes, ROOT)).ok).toBe(true);
  });

  it('fails at an opening that Sends, or whose control is refused', async () => {
    const sends = device.opens('opens', {
      steps: [
        Scene.control('accounts', 'EndSignIn', {}),
        device.send({ _tag: 'Added', name: 'mac' }) as never,
      ],
    });
    const sent = await play([sends], 'opens');
    expect(sent.failure).toEqual({
      scene: 'opens',
      step: 1,
      reason:
        "An opening's steps run before the app starts, so they are controls alone: send Added to Device goes in a Scene under it",
      address: null,
    });
    expect(sent.scenes[0]?.steps.map(({ ok }) => ok)).toEqual([true, false]);

    const refused = await play(
      [
        device.opens('opens', {
          steps: [Scene.control('accounts', 'SignOut', {})],
        }),
      ],
      'opens',
    );
    expect(refused.failure).toEqual({
      scene: 'opens',
      step: 0,
      reason: 'nobody is signed in',
      address: null,
    });
  });

  it('fails at a Message its Instance refuses', async () => {
    const root = device.opens('opens', {
      steps: [Scene.control('accounts', 'SignInAs', { name: 'Ada' })],
      next: [
        device.child('account', [
          account('clears its nickname', {
            steps: [account.send({ _tag: 'Nicknamed', nickname: '' })],
            expect: () => true,
          }),
        ]),
      ],
    });
    const report = await play([root], 'opens/account/clears-its-nickname');
    expect(report.ok).toBe(false);
    expect(report.failure).toMatchObject({
      scene: 'opens/account/clears-its-nickname',
      step: 0,
      address: 'Device/SignedIn:account',
    });
    expect(report.failure?.reason).toMatch(/^Account refused "Nicknamed": /);
    expect(failedIn(report)).toEqual({
      id: 'opens/account/clears-its-nickname',
      name: 'clears its nickname',
      kind: 'app',
      steps: [
        {
          label: 'send Nicknamed to Account',
          ok: false,
          reason: report.failure?.reason,
        },
      ],
      expect: 'skipped',
    });
  });

  it('fails at a Child not there', async () => {
    const root = device.opens('opens', {
      steps: [Scene.control('accounts', 'EndSignIn', {})],
      next: [
        device('names its account', {
          steps: [
            device.send('account', { _tag: 'Nicknamed', nickname: 'Ada' }),
          ],
        }),
        device('locks a pc', {
          steps: [
            Scene.control('accounts', 'SignInAs', { name: 'Ada' }),
            device.send('computers', 'pc', { _tag: 'Locked' }),
          ],
        }),
        device.child('computers', 'pc', [
          computer('locks it', { expect: (one) => one.model.locked }),
        ]),
      ],
    });
    const named = await play([root], 'opens/names-its-account');
    expect(named.failure).toEqual({
      scene: 'opens/names-its-account',
      step: 0,
      reason: 'Device has no Child account in SignedOut',
      address: 'Device',
    });
    expect(failedIn(named)?.steps).toEqual([
      {
        label: 'send Nicknamed to account',
        ok: false,
        reason: 'Device has no Child account in SignedOut',
      },
    ]);

    const locked = await play([root], 'opens/locks-a-pc');
    expect(locked.failure).toEqual({
      scene: 'opens/locks-a-pc',
      step: 1,
      reason: 'Device has no Child computers:pc in SignedIn',
      address: 'Device',
    });
    expect(failedIn(locked)?.steps.map(({ ok }) => ok)).toEqual([true, false]);

    const placed = await play([root], 'opens/computers:pc/locks-it', 50);
    expect(placed.failure).toEqual({
      scene: 'opens/computers:pc/locks-it',
      step: null,
      reason:
        'expect did not hold within 50ms: Device has no Child computers:pc in SignedOut',
      address: 'Device',
    });
  });

  it('fails at a control refused, with its reason', async () => {
    const root = device.opens('opens', {
      next: [
        device('signs out', {
          steps: [
            Scene.control('accounts', 'SignOut', {}),
            Scene.control('accounts', 'EndSignIn', {}),
          ],
          expect: () => true,
        }),
        device('reboots', { steps: [Scene.control('accounts', 'Reboot', {})] }),
      ],
    });
    const report = await play([root], 'opens/signs-out');
    expect(report.failure).toEqual({
      scene: 'opens/signs-out',
      step: 0,
      reason: 'nobody is signed in',
      address: null,
    });
    expect(failedIn(report)).toEqual({
      id: 'opens/signs-out',
      name: 'signs out',
      kind: 'app',
      steps: [
        {
          label: 'accounts: SignOut',
          ok: false,
          reason: 'nobody is signed in',
        },
        { label: 'accounts: EndSignIn', ok: false, reason: 'not played' },
      ],
      expect: 'skipped',
    });
    expect((await play([root], 'opens/reboots')).failure?.reason).toBe(
      'accounts has no control Reboot',
    );
  });

  it('fails when expect never holds, with the Instance as it was', async () => {
    const root = device.opens('opens', {
      next: [
        device('signs in', {
          steps: [Scene.control('accounts', 'EndSignIn', {})],
          expect: (one) => one._tag === 'SignedIn',
          next: [device('adds a pc')],
        }),
      ],
    });
    const report = await play([root], 'opens/signs-in/adds-a-pc', 50);
    expect(report).toEqual({
      id: 'opens/signs-in/adds-a-pc',
      kind: 'app',
      ok: false,
      failure: {
        scene: 'opens/signs-in',
        step: null,
        reason: 'expect did not hold within 50ms: Device is in SignedOut',
        address: 'Device',
      },
      scenes: [
        { id: 'opens', name: 'opens', kind: 'app', steps: [], expect: 'none' },
        {
          id: 'opens/signs-in',
          name: 'signs in',
          kind: 'app',
          steps: [{ label: 'accounts: EndSignIn', ok: true }],
          expect: 'failed',
        },
        {
          id: 'opens/signs-in/adds-a-pc',
          name: 'adds a pc',
          kind: 'app',
          steps: [],
          expect: 'none',
        },
      ],
    });
  });

  it('sees a State that holds only for a moment', async () => {
    const root = device.opens('opens', {
      next: [
        device('signs in and out', {
          steps: [
            Scene.control('accounts', 'SignInAs', { name: 'Ada' }),
            Scene.control('accounts', 'SignOut', {}),
          ],
          expect: (one) => one._tag === 'SignedOut',
        }),
      ],
    });
    expect((await play([root], 'opens/signs-in-and-out')).ok).toBe(true);
  });

  it('says when no Scene has the id, or the world has none', () =>
    run(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(DeviceLive, worldOf());
        expect(yield* Scene.play(stage, 'nope')).toEqual({
          id: 'nope',
          kind: 'app',
          ok: false,
          scenes: [],
          failure: {
            scene: 'nope',
            step: null,
            reason: 'No Scene has the id nope',
            address: null,
          },
        });
        const bare = yield* Scene.headless(
          DeviceLive,
          FakeWorld.make([accounts]),
        );
        expect((yield* Scene.play(bare, ROOT)).failure?.reason).toBe(
          'The Fake World has no Scenes: give FakeWorld.make the openings',
        );
      }),
    ));
});

const browser = (world: ReturnType<typeof worldOf>) => {
  let runtime: Runtime<typeof DeviceLive> | undefined;
  let scope: Scope.Closeable | undefined;
  const did: Array<string> = [];
  const app: Reopens = {
    draw: () => void did.push('drawn'),
    reopen: async ({ before, provide, running, drawn }) => {
      did.push(drawn === false ? 'opened undrawn' : 'opened');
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
      runtime = Runtime.make(DeviceLive, {
        layer: Layer.succeedContext(context),
        running: false,
      });
      if (running !== false) await runtime.start();
      if (Exit.isFailure(ran)) throw Cause.squash(ran.cause);
      return runtime;
    },
  };
  return {
    app,
    did,
    now: () => runtime!,
    close: async () => {
      await runtime?.dispose();
      if (scope) await Effect.runPromise(Scope.close(scope, Exit.void));
    },
  };
};

describe('Scene.stage', () => {
  it('plays on the app in a browser, reopened on a new build of the world each time', async () => {
    remembered.builds = [];
    const world = worldOf();
    const page = browser(world);
    const stage = Scene.stage(page.app, world);
    const report = await Effect.runPromise(
      Scene.play(stage, `${ADA}/adds-a-mac/computers:mac/locks-it`),
    );
    expect(report.ok).toBe(true);
    expect(page.now().running).toBe(true);

    await page.close();

    const refusing = worldOf([
      device.opens('opens', {
        steps: [Scene.control('accounts', 'SignOut', {})],
      }),
    ]);
    const other = browser(refusing);
    const refused = await Effect.runPromise(
      Scene.play(Scene.stage(other.app, refusing), 'opens'),
    );
    expect(refused.failure?.reason).toBe('nobody is signed in');
    expect(other.now().running).toBe(true);
    expect(remembered.builds).toEqual([{ playing: true }, { playing: true }]);
    await other.close();
  });

  it('draws the app once, when a play ends, whether it worked or not', async () => {
    const world = worldOf();
    const { app, did, close } = browser(world);
    const stage = Scene.stage(app, world);
    await Effect.runPromise(Scene.play(stage, `${ADA}/adds-a-mac`));
    await Effect.runPromise(Scene.play(stage, 'nope'));
    expect(did).toEqual(['opened undrawn', 'drawn', 'drawn']);
    await close();
  });
});
