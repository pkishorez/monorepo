import {
  Context,
  Deferred,
  Effect,
  Fiber,
  Layer,
  Option,
  Schema,
  Stream,
} from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Fake, FakeWorld, Scene } from '../index.ts';
import type { FakeNow } from '../types.ts';
import { Computers, OnOutdated, computers, newBuild } from './fakes.ts';

const run = <A>(effect: Effect.Effect<A, string, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const valuesOf = (now: Option.Option<ReadonlyArray<FakeNow>>) =>
  Option.getOrThrow(now).map(({ name, value }) => ({ name, value }));

describe('FakeWorld', () => {
  it("a Fake's layer sees a control's change", () =>
    run(
      Effect.gen(function* () {
        const world = FakeWorld.make([newBuild]);
        const context = yield* Layer.build(world.layer);
        const outdated = Context.get(context, OnOutdated);
        expect(yield* outdated.newer).toBe(false);
        const waiting = yield* Effect.forkScoped(outdated.waited);
        expect(yield* world.control('newBuild', 'PutOutNewerBuild', {})).toBe(
          'done',
        );
        yield* Fiber.join(waiting);
        expect(yield* outdated.newer).toBe(true);
      }),
    ));

  it('start replaces initial for the Fakes it names', () =>
    run(
      Effect.gen(function* () {
        const world = FakeWorld.make([newBuild, computers], {
          start: { newBuild: { newer: true } },
        });
        const context = yield* Layer.build(world.layer);
        expect(yield* Context.get(context, OnOutdated).newer).toBe(true);
        expect(yield* Context.get(context, Computers).names).toEqual(['mac']);
      }),
    ));

  it('every control that cannot run fails with its reason', () =>
    run(
      Effect.gen(function* () {
        const world = FakeWorld.make([newBuild, computers]);
        const reason = (fake: string, control: string, payload: unknown) =>
          Effect.flip(world.control(fake, control, payload));

        expect(yield* reason('computers', 'SignIn', { name: 'pc' })).toBe(
          'The Fake World has not started: build its layer first',
        );
        yield* Layer.build(world.layer);
        expect(yield* reason('printer', 'SignIn', {})).toBe(
          'No Fake is named printer',
        );
        expect(yield* reason('computers', 'Reboot', {})).toBe(
          'computers has no control Reboot',
        );
        expect(yield* reason('computers', 'toString', {})).toBe(
          'computers has no control toString',
        );
        expect(yield* reason('computers', 'SignIn', { name: 7 })).toMatch(
          /^computers SignIn refuses its payload: /,
        );
        expect(yield* reason('computers', 'SignIn', undefined)).toMatch(
          /^computers SignIn refuses its payload: /,
        );
        expect(yield* reason('computers', 'SignOut', { name: 'pc' })).toBe(
          'no computer named pc',
        );
      }),
    ));

  it('fakes streams every Fake as it is now, and after each change', () =>
    run(
      Effect.gen(function* () {
        const world = FakeWorld.make([newBuild, computers]);
        expect(yield* Stream.runHead(world.fakes)).toEqual(Option.some([]));

        yield* Layer.build(world.layer);
        const now = yield* Stream.runHead(world.fakes);
        expect(valuesOf(now)).toEqual([
          { name: 'newBuild', value: { newer: false } },
          { name: 'computers', value: { names: ['mac'] } },
        ]);
        const [, shown] = Option.getOrThrow(now);
        expect(shown?.state).toBe(computers.state);
        expect(shown?.controls).toEqual([
          { name: 'SignIn', payload: computers.controls.SignIn?.payload },
          { name: 'SignOut', payload: computers.controls.SignOut?.payload },
        ]);

        const first = yield* Deferred.make<void>();
        const seen = yield* world.fakes.pipe(
          Stream.tap(() => Deferred.succeed(first, undefined)),
          Stream.take(2),
          Stream.runCollect,
          Effect.forkScoped,
        );
        yield* Deferred.await(first);
        yield* world.control('computers', 'SignIn', { name: 'pc' });
        const [, after] = yield* Fiber.join(seen);
        expect(after?.map(({ value }) => value)).toEqual([
          { newer: false },
          { names: ['mac', 'pc'] },
        ]);
      }),
    ));

  it("the layer's Scope closing ends the world", () =>
    run(
      Effect.gen(function* () {
        const world = FakeWorld.make([computers]);
        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* Layer.build(world.layer);
            yield* world.control('computers', 'SignIn', { name: 'pc' });
          }),
        );
        expect(yield* Stream.runHead(world.fakes)).toEqual(Option.some([]));
        expect(
          yield* Effect.flip(world.control('computers', 'SignIn', {})),
        ).toBe('The Fake World has not started: build its layer first');

        const context = yield* Layer.build(world.layer);
        expect(yield* Context.get(context, Computers).names).toEqual(['mac']);
      }),
    ));

  it('follows the latest build open, then the one before it', () =>
    run(
      Effect.gen(function* () {
        const world = FakeWorld.make([computers]);
        const older = yield* Layer.build(world.layer);
        const newer = yield* Effect.scoped(
          Effect.gen(function* () {
            const context = yield* Layer.build(world.layer);
            yield* world.control('computers', 'SignIn', { name: 'pc' });
            return yield* Context.get(context, Computers).names;
          }),
        );
        expect(newer).toEqual(['mac', 'pc']);
        expect(yield* Context.get(older, Computers).names).toEqual(['mac']);

        yield* world.control('computers', 'SignOut', { name: 'mac' });
        expect(yield* Context.get(older, Computers).names).toEqual([]);
      }),
    ));

  it('a Fake uses the services of the Fakes before it', () =>
    run(
      Effect.gen(function* () {
        class Counted extends Context.Service<
          Counted,
          { readonly count: Effect.Effect<number> }
        >()('test/Counted') {}
        const counted = Fake.make({
          name: 'counted',
          state: Schema.Struct({}),
          initial: {},
          controls: {},
          layer: () =>
            Layer.effect(
              Counted,
              Effect.gen(function* () {
                const { names } = yield* Computers;
                return { count: Effect.map(names, (all) => all.length) };
              }),
            ),
        });
        const world = FakeWorld.make([computers, counted]);
        const context = yield* Layer.build(world.layer);
        expect(yield* Context.get(context, Counted).count).toBe(
          (yield* Context.get(context, Computers).names).length,
        );
        yield* world.control('computers', 'SignOut', { name: 'mac' });
        expect(yield* Context.get(context, Counted).count).toBe(
          (yield* Context.get(context, Computers).names).length,
        );
      }),
    ));

  it('refuses two Fakes of one name, and a start that names none', () => {
    const twin = { ...computers, name: 'computers' as string };
    expect(() => FakeWorld.make([computers, twin])).toThrow(
      'two Fakes are named computers',
    );
    expect(() =>
      FakeWorld.make([computers], {
        start: { printer: {} } as never,
      }),
    ).toThrow('start names printer, which is not one of its Fakes');
  });
  it("each Machine holds its own Fakes, named for it, over the world's", () =>
    run(
      Effect.gen(function* () {
        class Counted extends Context.Service<
          Counted,
          { readonly count: Effect.Effect<number> }
        >()('test/MachineCounted') {}
        const counted = Fake.make({
          name: 'counted',
          state: Schema.Struct({}),
          initial: {},
          controls: {},
          layer: () =>
            Layer.effect(
              Counted,
              Effect.map(Computers, ({ names }) => ({
                count: Effect.map(names, (all) => all.length),
              })),
            ),
        });
        const world = FakeWorld.make([newBuild], {
          machines: { ada: [computers, counted], grace: [computers, counted] },
        });
        const top = yield* Layer.build(world.layer);
        const machine = (name: 'ada' | 'grace') =>
          Effect.provideContext(Layer.build(world.machine(name)), top);
        const ada = yield* machine('ada');
        const grace = yield* machine('grace');
        expect(
          (yield* Stream.runHead(world.fakes)).pipe(
            Option.map((fakes) => fakes.map(({ name }) => name)),
          ),
        ).toEqual(
          Option.some([
            'newBuild',
            'ada.computers',
            'ada.counted',
            'grace.computers',
            'grace.counted',
          ]),
        );
        expect(
          yield* world.control('ada.computers', 'SignIn', { name: 'pc' }),
        ).toBe('done');
        expect(yield* Context.get(ada, Counted).count).toBe(2);
        expect(yield* Context.get(grace, Counted).count).toBe(1);
      }),
    ));

  it('shows and runs only its groups, when it is given some', () =>
    run(
      Effect.gen(function* () {
        const office = Fake.group({
          name: 'office',
          state: Schema.Struct({ desks: Schema.Unknown }),
          now: (fakes) => ({ desks: fakes['ada.computers'] }),
          controls: {
            Hire: Fake.steps(
              Schema.Struct({ names: Schema.Array(Schema.String) }),
              ({ names }) =>
                names.map((name) =>
                  Scene.control('ada.computers', 'SignIn', { name }),
                ),
            ),
            Fire: Fake.steps(Schema.Struct({}), () => [
              Scene.control('ada.computers', 'SignOut', { name: 'nobody' }),
            ]),
          },
        });
        const world = FakeWorld.make([newBuild], {
          machines: { ada: [computers] },
          groups: [office],
        });
        yield* Layer.build(world.layer);
        yield* world.control('office', 'Hire', { names: ['pc', 'mini'] });
        const [shown, ...others] = Option.getOrThrow(
          yield* Stream.runHead(world.fakes),
        );
        expect(others).toEqual([]);
        expect(shown).toMatchObject({
          name: 'office',
          value: { desks: { names: ['mac', 'pc', 'mini'] } },
          initial: { desks: { names: ['mac'] } },
          controls: [{ name: 'Hire' }, { name: 'Fire' }],
        });
        expect(yield* Effect.flip(world.control('office', 'Fire', {}))).toBe(
          'no computer named nobody',
        );
        expect(
          yield* Effect.flip(world.control('newBuild', 'PutOutNewerBuild', {})),
        ).toBe('No Fake is named newBuild');
      }),
    ));

  it('gives the Machines of the build that is open, and dies for one it lacks', () =>
    run(
      Effect.gen(function* () {
        const world = FakeWorld.make([], {
          machines: { ada: [computers], grace: [computers] },
        });
        const top = yield* Layer.build(world.layer);
        const machine = (name: 'ada' | 'grace') =>
          Effect.provideContext(Layer.build(world.machine(name)), top);
        const ada = yield* machine('ada');
        const grace = yield* machine('grace');
        yield* world.control('grace.computers', 'SignIn', { name: 'mini' });
        expect(yield* Context.get(ada, Computers).names).toEqual(['mac']);
        expect(yield* Context.get(grace, Computers).names).toEqual([
          'mac',
          'mini',
        ]);
        const unknown = world.machine('nobody' as 'ada');
        const exit = yield* Effect.exit(
          Effect.provideContext(Layer.build(unknown), top),
        );
        expect(exit._tag).toBe('Failure');
      }),
    ));
});
