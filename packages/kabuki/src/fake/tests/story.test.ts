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
import { FakeWorld, Story } from '../index.ts';
import type { Opening, Reopens, Report, World } from '../types.ts';
import {
  Accounts,
  DeviceLive,
  account,
  accountStories,
  accounts,
  computer,
  device,
  remembered,
  stories,
  worldOf,
} from './app.ts';

/*
 * Stories: their ids and the order they are listed in, a world built anew
 * and told it is Playing for each play, and playing the path to one,
 * headless and on an app as a browser runs it: an opening's controls
 * before the app starts and its `expect` from the first Snapshot, passing
 * through a Child's Stories and an `each` Child's, and failing at an
 * opening that Sends, a Message refused, a Child not there, a control
 * refused, and an `expect` that never holds.
 */

const run = <A>(effect: Effect.Effect<A, string, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const ROOT = 'the-user-opens-the-app';
const ADA = `${ROOT}/signs-in-as-ada`;

/** Plays one Story, on a headless Stage of its own. */
const play = (openings: ReadonlyArray<Opening>, id: string, timeout = 200) =>
  run(
    Effect.gen(function* () {
      const stage = yield* Story.headless(DeviceLive, worldOf(openings));
      return yield* Story.play(stage, id, { timeout });
    }),
  );

/** Waits until the app's root is in a State. */
const inState = (runtime: Runtime<any>, tag: string) =>
  runtime.changes.pipe(
    Stream.filter(({ root }) => root._tag === tag),
    Stream.runHead,
  );

/** The Story on the path where the Report says it failed. */
const failedIn = (report: Report) =>
  report.stories.find(({ id }) => id === report.failure?.story);

describe('Story.list', () => {
  it('lists every Story depth first, each with its id, parent and Actor', () => {
    expect(Story.list(stories)).toEqual([
      {
        id: ROOT,
        name: 'The user opens the app',
        depth: 0,
        parent: null,
        actor: 'Device',
      },
      {
        id: `${ROOT}/has-never-signed-in`,
        name: 'has never signed in',
        depth: 1,
        parent: ROOT,
        actor: 'Device',
      },
      {
        id: ADA,
        name: 'signs in as Ada',
        depth: 1,
        parent: ROOT,
        actor: 'Device',
      },
      {
        id: `${ADA}/account/picks-a-nickname`,
        name: 'picks a nickname',
        depth: 2,
        parent: ADA,
        actor: 'Account',
      },
      {
        id: `${ADA}/adds-a-mac`,
        name: 'adds a Mac',
        depth: 2,
        parent: ADA,
        actor: 'Device',
      },
      {
        id: `${ADA}/adds-a-mac/computers:mac/locks-it`,
        name: 'locks it',
        depth: 3,
        parent: `${ADA}/adds-a-mac`,
        actor: 'Computer',
      },
      {
        id: 'ada-opens-the-app',
        name: 'Ada opens the app',
        depth: 0,
        parent: null,
        actor: 'Device',
      },
      {
        id: 'ada-opens-the-app/sees-her-account',
        name: 'sees her account',
        depth: 1,
        parent: 'ada-opens-the-app',
        actor: 'Device',
      },
    ]);
  });

  it('makes each name a slug', () => {
    const [root] = Story.list([
      device('Chooses Google, and Google fails — café!'),
    ]);
    expect(root?.id).toBe('chooses-google-and-google-fails-cafe');
  });

  it('throws when two siblings share an id, a Child its slot, or two openings one', () => {
    const one = (next: Opening['next']) => [device('opens', { next })];
    expect(() =>
      Story.list(one([device('signs in'), device('Signs in!')])),
    ).toThrow('two Stories under opens with the id opens/signs-in');
    expect(() =>
      Story.list(
        one([
          device.child('account', accountStories),
          device.child('account', accountStories),
        ]),
      ),
    ).toThrow('two Stories under opens with the id opens/account');
    expect(() =>
      Story.list(
        one([
          device.child('account', [account('renames'), account('Renames.')]),
        ]),
      ),
    ).toThrow('two Stories under opens/account with the id');
    expect(() => Story.list([device('opens'), device('Opens')])).toThrow(
      'two Stories are openings with the id opens',
    );
    expect(() => worldOf(one([device('a'), device('A')]))).toThrow(
      'with the id opens/a',
    );
  });
});

describe("A play's world", () => {
  it('is built anew for each play, told it is Playing, so nothing remembered is loaded', () =>
    run(
      Effect.gen(function* () {
        remembered.builds = [];
        remembered.last = { checked: true, user: 'Grace' };
        const world = worldOf();

        // Built as an app is, it loads who it remembers.
        yield* Effect.scoped(
          Effect.gen(function* () {
            const context = yield* Layer.build(world.layer);
            expect(
              yield* Stream.runHead(Context.get(context, Accounts).changes),
            ).toEqual(Option.some({ checked: true, user: 'Grace' }));
          }),
        );

        const stage = yield* Story.headless(DeviceLive, world);
        const signedIn = yield* Story.play(stage, ADA);
        expect(signedIn.ok).toBe(true);
        expect(remembered.last).toEqual({ checked: true, user: 'Ada' });
        // A new build: Ada, signed in on the last, is not there.
        const opened = yield* Story.play(stage, ROOT);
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

describe('Story.play', () => {
  it('plays the path to a Story through a Child and an each Child', async () => {
    const report = await play(
      stories,
      `${ADA}/adds-a-mac/computers:mac/locks-it`,
    );
    expect(report).toEqual({
      id: `${ADA}/adds-a-mac/computers:mac/locks-it`,
      ok: true,
      failure: null,
      stories: [
        { id: ROOT, name: 'The user opens the app', steps: [], expect: 'held' },
        {
          id: ADA,
          name: 'signs in as Ada',
          steps: [{ label: 'accounts: SignInAs', ok: true }],
          expect: 'held',
        },
        {
          id: `${ADA}/adds-a-mac`,
          name: 'adds a Mac',
          steps: [{ label: 'send Added to Device', ok: true }],
          expect: 'held',
        },
        {
          id: `${ADA}/adds-a-mac/computers:mac/locks-it`,
          name: 'locks it',
          steps: [{ label: 'send Locked to Computer', ok: true }],
          expect: 'held',
        },
      ],
    });
  });

  it("plays a Child's Stories on its Instance", async () => {
    const report = await play(stories, `${ADA}/account/picks-a-nickname`);
    expect(report.ok).toBe(true);
    expect(report.stories.map(({ id }) => id)).toEqual([
      ROOT,
      ADA,
      `${ADA}/account/picks-a-nickname`,
    ]);
  });

  it('opens the app anew each time, and leaves it to drive', () =>
    run(
      Effect.gen(function* () {
        const stage = yield* Story.headless(DeviceLive, worldOf());
        expect((yield* Story.play(stage, `${ADA}/adds-a-mac`)).ok).toBe(true);
        expect((yield* Story.play(stage, ROOT)).ok).toBe(true);

        // Opened, the app is the caller's: here, made stopped, until started.
        const runtime = yield* stage.open(Effect.void);
        expect(runtime.running).toBe(false);
        expect(runtime.snapshot.root).toMatchObject({
          _tag: 'Checking',
          model: { computers: [] },
        });
        yield* Effect.promise(() => runtime.start());
        yield* stage.world.control('accounts', 'EndSignIn', {});
        yield* inState(runtime, 'SignedOut');

        // The next opening lets it go, and builds the world anew before it.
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
    const report = await play(stories, 'ada-opens-the-app/sees-her-account');
    expect(report).toEqual({
      id: 'ada-opens-the-app/sees-her-account',
      ok: true,
      failure: null,
      stories: [
        {
          id: 'ada-opens-the-app',
          name: 'Ada opens the app',
          steps: [{ label: 'accounts: SignInAs', ok: true }],
          expect: 'held',
        },
        {
          id: 'ada-opens-the-app/sees-her-account',
          name: 'sees her account',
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
    const seen = Story.for(DeviceLive);
    const opening = seen('the user opens the app', {
      next: [
        seen('signs in as Grace', {
          steps: [Story.control('accounts', 'SignInAs', { name: 'Grace' })],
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
    // Nothing holds the app in Checking once Ada is signed in: init is not checked.
    const opening = await play(
      [
        device('opens as Ada', {
          steps: [Story.control('accounts', 'SignInAs', { name: 'Ada' })],
          expect: (one) => one._tag === 'Checking',
        }),
      ],
      'opens-as-ada',
      50,
    );
    expect(opening.failure).toEqual({
      story: 'opens-as-ada',
      step: null,
      reason: 'expect did not hold within 50ms: Device is in SignedIn',
      address: 'Device',
    });

    // Nor the State before the app has heard a control.
    const after = await play(
      [
        device('opens', {
          next: [
            device('signs in', {
              steps: [Story.control('accounts', 'SignInAs', { name: 'Ada' })],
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

    // A State a Fake holds is seen: the first opening's Checking.
    expect((await play(stories, ROOT)).ok).toBe(true);
  });

  it('fails at an opening that Sends, or whose control is refused', async () => {
    const sends = device('opens', {
      steps: [
        Story.control('accounts', 'EndSignIn', {}),
        device.send({ _tag: 'Added', name: 'mac' }),
      ],
    });
    // A send in an opening is a type error too; here it is played anyway.
    const sent = await play([sends as never], 'opens');
    expect(sent.failure).toEqual({
      story: 'opens',
      step: 1,
      reason:
        "An opening's steps run before the app starts, so they are controls alone: send Added to Device goes in a Story under it",
      address: null,
    });
    expect(sent.stories[0]?.steps.map(({ ok }) => ok)).toEqual([true, false]);

    const refused = await play(
      [device('opens', { steps: [Story.control('accounts', 'SignOut', {})] })],
      'opens',
    );
    expect(refused.failure).toEqual({
      story: 'opens',
      step: 0,
      reason: 'nobody is signed in',
      address: null,
    });
  });

  it('fails at a Message its Instance refuses', async () => {
    const root = device('opens', {
      steps: [Story.control('accounts', 'SignInAs', { name: 'Ada' })],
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
      story: 'opens/account/clears-its-nickname',
      step: 0,
      address: 'Device/SignedIn:account#1',
    });
    expect(report.failure?.reason).toMatch(/^Account refused "Nicknamed": /);
    expect(failedIn(report)).toEqual({
      id: 'opens/account/clears-its-nickname',
      name: 'clears its nickname',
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
    const root = device('opens', {
      steps: [Story.control('accounts', 'EndSignIn', {})],
      next: [
        device('names its account', {
          steps: [
            device.send('account', { _tag: 'Nicknamed', nickname: 'Ada' }),
          ],
        }),
        device('locks a pc', {
          steps: [
            Story.control('accounts', 'SignInAs', { name: 'Ada' }),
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
      story: 'opens/names-its-account',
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
      story: 'opens/locks-a-pc',
      step: 1,
      reason: 'Device has no Child computers:pc in SignedIn',
      address: 'Device',
    });
    expect(failedIn(locked)?.steps.map(({ ok }) => ok)).toEqual([true, false]);

    const placed = await play([root], 'opens/computers:pc/locks-it', 50);
    expect(placed.failure).toEqual({
      story: 'opens/computers:pc/locks-it',
      step: null,
      reason:
        'expect did not hold within 50ms: Device has no Child computers:pc in SignedOut',
      address: 'Device',
    });
  });

  it('fails at a control refused, with its reason', async () => {
    const root = device('opens', {
      next: [
        device('signs out', {
          steps: [
            Story.control('accounts', 'SignOut', {}),
            Story.control('accounts', 'EndSignIn', {}),
          ],
          expect: () => true,
        }),
        device('reboots', { steps: [Story.control('accounts', 'Reboot', {})] }),
      ],
    });
    const report = await play([root], 'opens/signs-out');
    expect(report.failure).toEqual({
      story: 'opens/signs-out',
      step: 0,
      reason: 'nobody is signed in',
      address: null,
    });
    expect(failedIn(report)).toEqual({
      id: 'opens/signs-out',
      name: 'signs out',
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
    const root = device('opens', {
      next: [
        device('signs in', {
          steps: [Story.control('accounts', 'EndSignIn', {})],
          expect: (one) => one._tag === 'SignedIn',
          next: [device('adds a pc')],
        }),
      ],
    });
    const report = await play([root], 'opens/signs-in/adds-a-pc', 50);
    expect(report).toEqual({
      id: 'opens/signs-in/adds-a-pc',
      ok: false,
      failure: {
        story: 'opens/signs-in',
        step: null,
        reason: 'expect did not hold within 50ms: Device is in SignedOut',
        address: 'Device',
      },
      stories: [
        { id: 'opens', name: 'opens', steps: [], expect: 'none' },
        {
          id: 'opens/signs-in',
          name: 'signs in',
          steps: [{ label: 'accounts: EndSignIn', ok: true }],
          expect: 'failed',
        },
        {
          id: 'opens/signs-in/adds-a-pc',
          name: 'adds a pc',
          steps: [],
          expect: 'none',
        },
      ],
    });
  });

  it('sees a State that holds only for a moment', async () => {
    const root = device('opens', {
      next: [
        device('signs in and out', {
          steps: [
            Story.control('accounts', 'SignInAs', { name: 'Ada' }),
            Story.control('accounts', 'SignOut', {}),
          ],
          expect: (one) => one._tag === 'SignedOut',
        }),
      ],
    });
    expect((await play([root], 'opens/signs-in-and-out')).ok).toBe(true);
  });

  it('says when no Story has the id, or the world has none', () =>
    run(
      Effect.gen(function* () {
        const stage = yield* Story.headless(DeviceLive, worldOf());
        expect(yield* Story.play(stage, 'nope')).toEqual({
          id: 'nope',
          ok: false,
          stories: [],
          failure: {
            story: 'nope',
            step: null,
            reason: 'No Story has the id nope',
            address: null,
          },
        });
        const bare = yield* Story.headless(
          DeviceLive,
          FakeWorld.make([accounts]),
        );
        expect((yield* Story.play(bare, ROOT)).failure?.reason).toBe(
          'The Fake World has no Stories: give FakeWorld.make the openings',
        );
      }),
    ));
});

/** An app in a browser as `Story.stage` reads it: what `AppRuntime.reopen` does, with no React. */
const browser = (world: ReturnType<typeof worldOf>) => {
  let runtime: Runtime<typeof DeviceLive> | undefined;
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
    now: () => runtime!,
    close: async () => {
      await runtime?.dispose();
      if (scope) await Effect.runPromise(Scope.close(scope, Exit.void));
    },
  };
};

describe('Story.stage', () => {
  it('plays on the app in a browser, reopened on a new build of the world each time', async () => {
    remembered.builds = [];
    const world = worldOf();
    const page = browser(world);
    const stage = Story.stage(page.app, world);
    const report = await Effect.runPromise(
      Story.play(stage, `${ADA}/adds-a-mac/computers:mac/locks-it`),
    );
    expect(report.ok).toBe(true);
    expect(page.now().running).toBe(true);

    await page.close();

    // An opening's control refused: the app is opened all the same, to drive.
    const refusing = worldOf([
      device('opens', { steps: [Story.control('accounts', 'SignOut', {})] }),
    ]);
    const other = browser(refusing);
    const refused = await Effect.runPromise(
      Story.play(Story.stage(other.app, refusing), 'opens'),
    );
    expect(refused.failure?.reason).toBe('nobody is signed in');
    expect(other.now().running).toBe(true);
    expect(remembered.builds).toEqual([{ playing: true }, { playing: true }]);
    await other.close();
  });
});
