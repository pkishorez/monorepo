import { Effect, Layer, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Runtime } from '../../core/index.ts';
import { FakeWorld, Locator, Move, Scene, Step } from '../index.ts';
import type { MoveStep, MovesFor } from '../types.ts';
import {
  AccountLive,
  DeviceLive,
  accounts,
  remembered,
  worldOf,
} from './app.ts';

const signInAsAda = Move.make('Signs in as Ada', [
  Step.gap(1),
  accounts.do.SignInAs({ name: 'Ada' }),
]);

const signOut = Move.make('Signs out', [accounts.do.SignOut()]);

const moves: ReadonlyArray<MovesFor> = [
  Move.for(DeviceLive, (device, world) => [
    device._tag !== 'SignedIn' && signInAsAda,
    accounts.now(world).user !== null && signOut,
  ]),
  Move.for(AccountLive, (account) => [
    Move.make(`Forgets ${account.model.nickname}`, [accounts.do.EndSignIn()]),
  ]),
];

const world = FakeWorld.make([accounts], { moves });

const run = <A>(effect: Effect.Effect<A, unknown, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const statesNow = Effect.map(Stream.runHead(world.fakes), (fakes) =>
  Object.fromEntries(
    Option.getOrThrow(fakes).map(({ name, value }) => [name, value]),
  ),
);

const opened = Effect.gen(function* () {
  const context = yield* Layer.build(world.layer);
  return yield* Runtime.scoped(DeviceLive, {
    layer: Layer.succeedContext(context),
  });
});

const names = (runtime: Runtime<typeof DeviceLive>) =>
  Effect.map(statesNow, (states) =>
    Move.possible(runtime, world.moves, states).map(({ actor, name }) => [
      actor,
      name,
    ]),
  );

let screen: HTMLElement;

beforeEach(() => {
  remembered.last = undefined;
  screen = document.createElement('div');
  document.body.append(screen);
});

afterEach(() => screen.remove());

const add = Locator.role('button', { name: 'Add' });

const played = (steps: ReadonlyArray<MoveStep>, timeout = 1000) =>
  Move.play({ world, screen }, steps, { speed: 0, timeout });

describe('Move', () => {
  it('offers only what is possible from where every live Actor is', () =>
    run(
      Effect.gen(function* () {
        const runtime = yield* opened;
        expect(yield* names(runtime)).toEqual([['Device', 'Signs in as Ada']]);
        yield* played(signInAsAda.steps);
        yield* Effect.orDie(
          runtime.root.until(({ _tag }) => _tag === 'SignedIn'),
        );
        expect(yield* names(runtime)).toEqual([
          ['Device', 'Signs out'],
          ['Account', 'Forgets Ada'],
        ]);
      }),
    ));

  it('takes its steps in order, and tells each as it starts', () =>
    run(
      Effect.gen(function* () {
        yield* Layer.build(world.layer);
        const told: Array<number> = [];
        yield* Move.play({ world }, signInAsAda.steps, {
          speed: 0,
          onStep: (at) => Effect.sync(() => void told.push(at)),
        });
        expect(told).toEqual([0, 1]);
        expect(accounts.now(yield* statesNow).user).toBe('Ada');
      }),
    ));

  it('waits for a button to appear, and for a control the world refuses for now', () =>
    run(
      Effect.gen(function* () {
        yield* Layer.build(world.layer);
        const clicks: Array<string> = [];
        queueMicrotask(() => {
          const button = document.createElement('button');
          button.textContent = 'Add';
          button.addEventListener('click', () => clicks.push('Add'));
          screen.append(button);
        });
        yield* Effect.forkScoped(
          Effect.andThen(
            Effect.yieldNow,
            world.control('accounts', 'SignInAs', { name: 'Ada' }),
          ),
        );
        yield* played([Step.click(add), accounts.do.SignOut()]);
        expect(clicks).toEqual(['Add']);
        expect(accounts.now(yield* statesNow).user).toBeNull();
      }),
    ));

  it('stops at the step that cannot be taken, and says why', () =>
    run(
      Effect.gen(function* () {
        yield* Layer.build(world.layer);
        expect(
          yield* Effect.flip(
            played([Step.click(add), accounts.do.EndSignIn()], 20),
          ),
        ).toBe('click button "Add": no button "Add"');
        expect(yield* Effect.flip(played([accounts.do.SignOut()], 20))).toBe(
          'accounts: SignOut: nobody is signed in',
        );
        expect(accounts.now(yield* statesNow).checked).toBe(false);
      }),
    ));

  it('gives a Scene its steps, played with no gap', async () => {
    const device = Scene.for(DeviceLive);
    const scenes = worldOf([
      device.opens('Opens', {
        next: [
          device('is signed in', {
            steps: signInAsAda.steps,
            expect: (one) => one._tag === 'SignedIn',
          }),
        ],
      }),
    ]);
    const report = await run(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(DeviceLive, scenes);
        return yield* Scene.play(stage, 'opens/is-signed-in', { timeout: 500 });
      }),
    );
    expect(report.failure).toBeNull();
  });
});
