import {
  Cause,
  Context,
  Data,
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Queue,
  Schema,
  Stream,
} from 'effect';
import type { Scope } from 'effect';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Actor, Command } from '../public.ts';
import { Stopped } from '../runtime/index.ts';
import {
  line,
  run as runNever,
  settle,
  stop,
  scoped,
  send,
} from './fixtures.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  runNever(Effect.orDie(effect));

class Probe extends Context.Service<
  Probe,
  { readonly peers: Effect.Effect<ReadonlyArray<string>> }
>()('test/Probe') {}

class Closed extends Data.TaggedError('Closed')<{}> {}

const Socket = Actor.define('Socket', {
  requires: [Probe],
  model: Schema.Struct({ url: Schema.String, sent: Schema.Number }),
  state: Schema.TaggedUnion({
    Closed: {},
    Open: { since: Schema.Number },
  }),
  message: Schema.TaggedUnion({ Opened: {}, Dropped: {}, Sent: {} }),
  operations: {
    url: { result: Schema.String },
    sentOver: { args: { than: Schema.Number }, result: Schema.Boolean },
    sentAtLeast: { args: Schema.Number, result: Schema.Boolean },
    peers: { result: Schema.Array(Schema.String) },
    openFor: { result: Schema.Number },
  },
});

const SocketLive = Socket.build({
  init: () => ({
    model: { url: 'wss://a', sent: 0 },
    state: { _tag: 'Closed' },
  }),
  on: {
    Opened: (_, { at }) => ({ state: { _tag: 'Open', since: at } }),
    Dropped: () => ({ state: { _tag: 'Closed' } }),
    Sent: (_, { model }) => ({ model: { ...model, sent: model.sent + 1 } }),
  },
  operations: {
    url: (self) => Effect.map(self.get, ({ model }) => model.url),
    sentOver: (self, { than }) =>
      Effect.map(self.get, ({ model }) => model.sent > than),
    sentAtLeast: (self, than) =>
      Effect.map(self.get, ({ model }) => model.sent >= than),
    peers: () => Effect.flatMap(Probe, (probe) => probe.peers),
    openFor: (self) =>
      Effect.gen(function* () {
        const { state } = yield* self.get;
        if (state._tag !== 'Open') return yield* new Closed();
        return (yield* self.now) - state.since;
      }),
  },
});

const ProbeLive = Layer.succeed(Probe, { peers: Effect.succeed(['b', 'c']) });

describe('an Operation', () => {
  it('answers from the Instance, with args, at the top in every State', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(SocketLive, { layer: ProbeLive });
        const socket = running.root;
        expect(yield* socket.operations.url()).toBe('wss://a');
        expect(yield* socket.operations.sentOver({ than: 0 })).toBe(false);
        socket.send({ _tag: 'Sent' });
        expect(yield* socket.operations.sentOver({ than: 0 })).toBe(true);
        socket.send({ _tag: 'Opened' });
        expect(yield* socket.operations.url()).toBe('wss://a');

        expectTypeOf(socket.operations.url).returns.toEqualTypeOf<
          Effect.Effect<string, Stopped>
        >();
        expectTypeOf(socket.operations.sentOver)
          .parameter(0)
          .toEqualTypeOf<{ readonly than: number }>();
        expectTypeOf(socket.operations.sentAtLeast)
          .parameter(0)
          .toEqualTypeOf<number>();
        expect(yield* socket.operations.sentAtLeast(1)).toBe(true);
        expect(yield* socket.operations.sentAtLeast(2)).toBe(false);
        // @ts-expect-error: an Operation that declares args is asked with them.
        void socket.operations.sentOver();
        // @ts-expect-error: an Operation that declares none is asked with none.
        void socket.operations.url(1);
      }),
    ));

  it("is answered in every State, and runs with the Actor's Capabilities", () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(SocketLive, { layer: ProbeLive });
        const socket = running.root;
        if (socket._tag === 'Closed')
          expectTypeOf(socket.operations).toHaveProperty('peers');
        expect(Object.keys(socket.operations)).toEqual([
          'url',
          'sentOver',
          'sentAtLeast',
          'peers',
          'openFor',
        ]);
        expect(yield* socket.operations.peers()).toEqual(['b', 'c']);
        expect(yield* Effect.flip(socket.operations.openFor())).toBeInstanceOf(
          Closed,
        );

        socket.send({ _tag: 'Opened' });
        const open = running.root;
        if (open._tag !== 'Open') throw new Error('not Open');
        expect(yield* open.operations.peers()).toEqual(['b', 'c']);
        expect(yield* open.operations.openFor()).toBeGreaterThanOrEqual(0);
        expectTypeOf(open.operations.openFor).returns.toEqualTypeOf<
          Effect.Effect<number, Closed | Stopped>
        >();
        expectTypeOf(open.operations.peers).returns.toEqualTypeOf<
          Effect.Effect<ReadonlyArray<string>, Stopped>
        >();
      }),
    ));

  it('fails as Stopped while the Runtime is stopped', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(SocketLive, { layer: ProbeLive });
        const socket = running.root;
        yield* stop(running);
        const refused = yield* Effect.flip(socket.operations.url());
        expect(refused._tag).toBe('Stopped');
      }),
    ));

  it('goes on when its Instance changes State while it answers', () =>
    run(
      Effect.gen(function* () {
        const hold = yield* Deferred.make<ReadonlyArray<string>>();
        const running = yield* scoped(SocketLive, {
          layer: Layer.succeed(Probe, { peers: Deferred.await(hold) }),
        });
        const socket = running.root;
        socket.send({ _tag: 'Opened' });
        const open = running.root;
        if (open._tag !== 'Open') throw new Error('not Open');
        const asking = yield* Effect.forkChild(open.operations.peers());
        yield* settle;
        socket.send({ _tag: 'Dropped' });
        yield* settle;
        expect(asking.pollUnsafe()).toBeUndefined();
        yield* Deferred.succeed(hold, ['d']);
        expect(yield* Fiber.join(asking)).toEqual(['d']);
      }),
    ));

  it('is cancelled when a Snapshot restored starts the app over, though its Instance keeps its Path', () =>
    run(
      Effect.gen(function* () {
        const hold = yield* Deferred.make<ReadonlyArray<string>>();
        const running = yield* scoped(SocketLive, {
          layer: Layer.succeed(Probe, { peers: Deferred.await(hold) }),
        });
        const socket = running.root;
        socket.send({ _tag: 'Opened' });
        const open = running.root;
        if (open._tag !== 'Open') throw new Error('not Open');
        const asking = yield* Effect.forkChild(
          Effect.flip(open.operations.peers()),
        );
        yield* settle;
        yield* Effect.promise(() => running.restore(running.snapshot));
        expect(open.stopped).toBe(false);
        expect((yield* Fiber.join(asking))._tag).toBe('Stopped');
        yield* Deferred.succeed(hold, []);
      }),
    ));

  describe('below an Instance that stops', () => {
    class Wait extends Context.Service<
      Wait,
      { readonly answer: Effect.Effect<string> }
    >()('test/Wait') {}

    const Bulb = Actor.define('Bulb', {
      requires: [Wait],
      operations: { glow: { result: Schema.String } },
    }).build({
      operations: { glow: () => Effect.flatMap(Wait, (w) => w.answer) },
    });
    const Lamp = Actor.define('Lamp', { requires: [Wait] }).build({
      children: { bulb: Actor.child(Bulb) },
    });
    const Room = Actor.define('Room', {
      requires: [Wait],
      model: Schema.Struct({ lit: Schema.Boolean }),
      message: Schema.TaggedUnion({ Switched: {} }),
    }).build({
      init: () => ({ model: { lit: true } }),
      children: {
        lamp: Actor.child(Lamp, { while: ({ model }) => model.lit }),
      },
      on: { Switched: (_, { model }) => ({ model: { lit: !model.lit } }) },
    });

    const asking = Effect.gen(function* () {
      const hold = yield* Deferred.make<string>();
      const running = yield* scoped(Room, {
        layer: Layer.succeed(Wait, { answer: Deferred.await(hold) }),
      });
      const bulb = running.root.children.lamp!.children.bulb;
      const fiber = yield* Effect.forkChild(
        Effect.flip(bulb.operations.glow()),
      );
      yield* settle;
      expect(fiber.pollUnsafe()).toBeUndefined();
      return { hold, running, fiber };
    });

    it('fails as Stopped when the Runtime stops', () =>
      run(
        Effect.gen(function* () {
          const { hold, running, fiber } = yield* asking;
          yield* stop(running);
          yield* Deferred.succeed(hold, 'late');
          expect(yield* Fiber.join(fiber)).toBeInstanceOf(Stopped);
        }),
      ));

    it('fails as Stopped when the Runtime stops while the Capabilities above it still build', () =>
      run(
        Effect.gen(function* () {
          const Shade = Actor.define('Shade', {
            requires: [Wait],
            operations: { glow: { result: Schema.String } },
          }).build({
            operations: { glow: () => Effect.flatMap(Wait, (w) => w.answer) },
          });
          const Stuck = Actor.define('Stuck', {}).build({
            provides: {
              capabilities: [Wait],
              layer: () => Layer.effect(Wait, Effect.never),
            },
            children: { shade: Actor.child(Shade) },
          });
          const running = yield* scoped(Stuck);
          const shade = running.root.children.shade;
          const fiber = yield* Effect.forkChild(
            Effect.flip(shade.operations.glow()),
          );
          yield* settle;
          expect(fiber.pollUnsafe()).toBeUndefined();
          yield* stop(running);
          expect(yield* Fiber.join(fiber)).toBeInstanceOf(Stopped);
        }),
      ));

    it('fails as Stopped when an ancestor is removed', () =>
      run(
        Effect.gen(function* () {
          const { hold, running, fiber } = yield* asking;
          send(running, 'Room', { _tag: 'Switched' });
          yield* settle;
          expect(running.snapshot.root.children).toEqual({});
          yield* Deferred.succeed(hold, 'late');
          expect(yield* Fiber.join(fiber)).toBeInstanceOf(Stopped);
        }),
      ));
  });

  it('passes its own failure through', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(SocketLive, {
          layer: Layer.succeed(Probe, { peers: Effect.die(new Error('boom')) }),
        });
        const socket = running.root;
        socket.send({ _tag: 'Opened' });
        const open = running.root;
        if (open._tag !== 'Open') throw new Error('not Open');
        const exit: Exit.Exit<unknown, unknown> = yield* Effect.exit(
          open.operations.peers(),
        );
        expect(exit._tag).toBe('Failure');
      }),
    ));

  it('is answered at the top only, never in a State', () => {
    expect(() =>
      Actor.define('InState', {
        state: Schema.TaggedUnion({ A: {}, B: {} }),
        operations: { same: { result: Schema.Number } },
        // @ts-expect-error: Operations are answered at the top.
      }).build({
        init: () => ({ state: { _tag: 'A' } }),
        states: {
          // @ts-expect-error: Operations are answered at the top.
          A: { operations: { same: () => Effect.succeed(2) } },
        },
      }),
    ).toThrow('Operations are answered at the top of `build`, not in A');
  });

  it('is answered only if `define` declares it', () => {
    expect(() =>
      // @ts-expect-error: no Operation `secret` is declared.
      Actor.define('Undeclared', {}).build({
        operations: { secret: () => Effect.succeed(1) },
      }),
    ).toThrow('Operation "secret" is answered but not declared in `define`');
  });

  it('is warned when declared but answered nowhere', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const logged: Array<unknown> = [];
    const log = vi
      .spyOn(console, 'log')
      .mockImplementation((...args) => void logged.push(args));
    Actor.define('Unanswered', {
      operations: { lost: { result: Schema.String } },
    }).build({});
    const said = JSON.stringify([...warn.mock.calls, ...logged]);
    warn.mockRestore();
    log.mockRestore();
    expect(said).toContain(
      'Operation \\"lost\\" is declared but answered nowhere',
    );
  });

  it('checks its args and its answer against what `define` declares', () =>
    run(
      Effect.gen(function* () {
        const Liar = Actor.define('Liar', {
          operations: {
            double: { args: { n: Schema.Number }, result: Schema.Number },
            name: { result: Schema.String },
          },
        }).build({
          operations: {
            double: (_, { n }) => Effect.succeed(n * 2),
            name: () => Effect.succeed(42 as unknown as string),
          },
        });
        const running = yield* scoped(Liar);
        const liar = running.root;
        expect(yield* liar.operations.double({ n: 2 })).toBe(4);
        const badArgs = yield* Effect.exit(
          liar.operations.double({ n: 'two' } as unknown as { n: number }),
        );
        expect(Exit.isFailure(badArgs) && String(badArgs.cause)).toContain(
          'the args of Operation "double" does not match its Schema',
        );
        const badAnswer = yield* Effect.exit(liar.operations.name());
        expect(Exit.isFailure(badAnswer) && String(badAnswer.cause)).toContain(
          'the answer of Operation "name" does not match its Schema',
        );
      }),
    ));

  it('keeps its Schemas on the definition, for a tool that describes it', () => {
    const { operations } = SocketLive.definition.schemas;
    expect(Object.keys(operations ?? {})).toEqual([
      'url',
      'sentOver',
      'sentAtLeast',
      'peers',
      'openFor',
    ]);
    expect(operations?.['url']?.args).toBeUndefined();
    expect(Schema.isSchema(operations?.['sentOver']?.args)).toBe(true);
    expect(operations?.['sentAtLeast']?.args).toBe(Schema.Number);
    expect(operations?.['peers']?.result).toBeDefined();
  });

  it('may reach only what its Actor Requires', () => {
    class Other extends Context.Service<Other, { readonly x: number }>()(
      'test/Other',
    ) {}
    Actor.define('Needy', {
      requires: [Probe],
      operations: {
        fine: { result: Schema.Array(Schema.String) },
        notFine: { result: Schema.Number },
      },
    }).build({
      operations: {
        fine: () => Effect.flatMap(Probe, (p) => p.peers),
        // @ts-expect-error: Other is not Required.
        notFine: () => Effect.map(Other, (o) => o.x),
      },
    });
  });

  it('answers what it declares', () => {
    Actor.define('Typed', {
      operations: { count: { result: Schema.Number } },
    }).build({
      operations: {
        // @ts-expect-error: the answer is not a number.
        count: () => Effect.succeed('three'),
      },
    });
  });
});

describe('an Operation that acts', () => {
  class Store extends Context.Service<
    Store,
    { readonly save: (title: string) => Effect.Effect<boolean> }
  >()('test/Store') {}

  class Refused extends Data.TaggedError('Refused')<{
    readonly reason: string;
  }> {}

  const save = Command.make('save', {
    args: Schema.Struct({ title: Schema.String }),
    run: ({ title }: { readonly title: string }) =>
      Effect.map(
        Store.use((store) => store.save(title)),
        (ok) => ({
          _tag: 'Saved' as const,
          ok,
        }),
      ),
  });

  const Doc = Actor.define('Doc', {
    requires: [Store],
    model: Schema.Struct({ title: Schema.String, saves: Schema.Number }),
    state: Schema.TaggedUnion({
      Idle: {},
      Saving: { title: Schema.String },
      Failed: { reason: Schema.String },
    }),
    message: Schema.TaggedUnion({
      Rename: { title: Schema.String },
      Saved: { ok: Schema.Boolean },
    }),
    operations: {
      rename: {
        args: { title: Schema.String },
        result: Schema.String,
        error: Schema.TaggedStruct('Refused', { reason: Schema.String }),
      },
      nudge: {
        result: Schema.Literals(['handled', 'ignored', 'queued', 'refused']),
      },
      titles: { stream: Schema.String },
      lying: { stream: Schema.String },
    },
  });

  const DocLive = Doc.build({
    init: () => ({
      model: { title: 'Untitled', saves: 0 },
      state: { _tag: 'Idle' },
    }),
    on: {
      Saved: ({ ok }, { model, state }) =>
        state._tag !== 'Saving'
          ? {}
          : ok
            ? {
                model: { title: state.title, saves: model.saves + 1 },
                state: { _tag: 'Idle' },
              }
            : { state: { _tag: 'Failed', reason: 'the store said no' } },
    },
    operations: {
      rename: (self, { title }) =>
        Effect.gen(function* () {
          const sent = yield* self.send({ _tag: 'Rename', title });
          if (sent !== 'handled') return yield* new Refused({ reason: 'busy' });
          const done = yield* self.until(
            ({ state }) => state._tag !== 'Saving',
          );
          if (done.state._tag === 'Failed')
            return yield* new Refused({ reason: done.state.reason });
          return done.model.title;
        }),
      nudge: (self) => self.send({ _tag: 'Rename', title: 'again' }),
      titles: (self) =>
        Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
          Stream.map(({ model }) => model.title),
          Stream.changes,
          Stream.toQueue({ capacity: 'unbounded' }),
        ),
      lying: () =>
        Stream.toQueue(Stream.make('a', 42 as unknown as string), {
          capacity: 1,
        }),
    },
    states: {
      Idle: {
        on: {
          Rename: ({ title }) => ({
            state: { _tag: 'Saving', title },
            command: save({ title }),
          }),
        },
      },
    },
  });

  const storing = (answer: Effect.Effect<boolean>) =>
    Layer.succeed(Store, { save: () => answer });

  it('Sends its Instance a Message, waits until what it holds says it is done, and answers', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(DocLive, {
          layer: storing(Effect.succeed(true)),
        });
        const doc = running.root;
        expect(yield* doc.operations.rename({ title: 'Plan' })).toBe('Plan');
        expect(running.root.model).toEqual({ title: 'Plan', saves: 1 });
        expectTypeOf(doc.operations.rename).returns.toEqualTypeOf<
          Effect.Effect<
            string,
            { readonly _tag: 'Refused'; readonly reason: string } | Stopped
          >
        >();
      }),
    ));

  it('fails with the failure `define` names, and the log keeps what it Sent, from it', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(DocLive, {
          layer: storing(Effect.succeed(false)),
        });
        const doc = running.root;
        const failed = yield* Effect.flip(
          doc.operations.rename({ title: 'X' }),
        );
        expect(failed).toMatchObject({
          _tag: 'Refused',
          reason: 'the store said no',
        });
        const sent = line(running).find(
          (entry) => 'message' in entry && entry.message._tag === 'Rename',
        );
        expect(sent?.from).toEqual({
          kind: 'operation',
          instance: 'Doc',
          name: 'rename',
        });
      }),
    ));

  it('is told what became of a Message it Sent', () =>
    run(
      Effect.gen(function* () {
        const hold = yield* Deferred.make<boolean>();
        const running = yield* scoped(DocLive, {
          layer: storing(Deferred.await(hold)),
        });
        running.root.send({ _tag: 'Rename', title: 'Slow' });
        const saving = running.root;
        if (saving._tag !== 'Saving') throw new Error('not Saving');
        expect(yield* saving.operations.nudge()).toBe('ignored');
      }),
    ));

  it('answers with a stream of values, checked, until its Instance stops', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(DocLive, {
          layer: storing(Effect.succeed(true)),
        });
        const doc = running.root;
        expectTypeOf(doc.operations.titles).returns.toEqualTypeOf<
          Effect.Effect<
            Queue.Dequeue<string, Stopped | Cause.Done>,
            never,
            Scope.Scope
          >
        >();
        const seen: Array<string> = [];
        const following = yield* Effect.forkChild(
          Effect.flip(
            Stream.runForEach(
              Stream.unwrap(
                Effect.map(doc.operations.titles(), Stream.fromQueue),
              ),
              (title) => Effect.sync(() => void seen.push(title)),
            ),
          ),
        );
        yield* settle;
        yield* doc.operations.rename({ title: 'Plan' });
        yield* settle;
        expect(seen).toEqual(['Untitled', 'Plan']);
        yield* stop(running);
        expect(yield* Fiber.join(following)).toBeInstanceOf(Stopped);

        const lies = yield* (yield* scoped(DocLive, {
          layer: storing(Effect.succeed(true)),
        })).root.operations.lying();
        expect(yield* Queue.take(lies)).toBe('a');
        const lying = yield* Effect.exit(Queue.take(lies));
        expect(Exit.isFailure(lying) && String(lying.cause)).toContain(
          'a value of Operation "lying" does not match its Schema',
        );
      }),
    ));

  it('declares one `result` or a `stream`, never both and never neither', () => {
    expect(() =>
      Actor.define('Both', {
        // @ts-expect-error: one or the other.
        operations: { x: { result: Schema.Number, stream: Schema.Number } },
      }),
    ).toThrow('declare exactly one');
    expect(() =>
      Actor.define('Neither', {
        // @ts-expect-error: one or the other.
        operations: { x: {} },
      }),
    ).toThrow('declare exactly one');
  });

  it('fails only as `define` names', () => {
    Actor.define('Strict', {
      operations: {
        go: { result: Schema.Number, error: Schema.String },
      },
    }).build({
      operations: {
        // @ts-expect-error: a number is not the failure `define` names.
        go: () => Effect.fail(1),
      },
    });
  });
});

describe('an Operation that streams', () => {
  class Wire extends Context.Service<
    Wire,
    {
      readonly lines: Effect.Effect<
        Queue.Dequeue<string, Broken | Cause.Done>,
        Broken,
        Scope.Scope
      >;
    }
  >()('test/Wire') {}

  class Broken extends Data.TaggedError('Broken')<{ readonly at: number }> {}

  const Tail = Actor.define('Tail', {
    requires: [Wire],
    model: { lines: Schema.Number },
    message: { Read: {} },
    operations: {
      lines: {
        stream: Schema.String,
        error: Schema.TaggedStruct('Broken', { at: Schema.Number }),
      },
      from: { args: { start: Schema.Number }, stream: Schema.Number },
      counts: { stream: Schema.Struct({ model: Schema.Unknown }) },
    },
  }).build({
    init: () => ({ model: { lines: 0 } }),
    on: { Read: (_, { model }) => ({ model: { lines: model.lines + 1 } }) },
    operations: {
      lines: () => Effect.flatMap(Wire, ({ lines }) => lines),
      from: (_, { start }) =>
        Stream.toQueue(Stream.range(start, start + 2), { capacity: 1 }),
      counts: (self) => self.changes,
    },
  });

  const tailing = Effect.gen(function* () {
    const wire = yield* Queue.unbounded<string, Broken | Cause.Done>();
    const wired = { open: 0 };
    const app = yield* scoped(Tail, {
      layer: Layer.succeed(Wire, {
        lines: Effect.acquireRelease(
          Effect.sync(() => {
            wired.open++;
            return Queue.asDequeue(wire);
          }),
          () => Effect.sync(() => void wired.open--),
        ),
      }),
    });
    return { app, wire, wired };
  });

  it('gives every value in order, then is done when its Actor is', () =>
    run(
      Effect.gen(function* () {
        const { app } = yield* tailing;
        const numbers = yield* app.root.operations.from({ start: 3 });
        expect(yield* Queue.take(numbers)).toBe(3);
        expect(yield* Queue.take(numbers)).toBe(4);
        expect(yield* Queue.take(numbers)).toBe(5);
        expect(Cause.isDone(yield* Effect.flip(Queue.take(numbers)))).toBe(
          true,
        );
        expect(
          yield* Stream.runCollect(
            Stream.unwrap(
              Effect.map(
                app.root.operations.from({ start: 0 }),
                Stream.fromQueue,
              ),
            ),
          ),
        ).toEqual([0, 1, 2]);
      }),
    ));

  it('may answer with what its Instance holds as it changes', () =>
    run(
      Effect.gen(function* () {
        const { app } = yield* tailing;
        const counts = yield* app.root.operations.counts();
        app.root.send({ _tag: 'Read' });
        app.root.send({ _tag: 'Read' });
        const seen = yield* Effect.replicateEffect(
          Effect.map(Queue.take(counts), ({ model }) => model),
          3,
        );
        expect(seen).toEqual([{ lines: 0 }, { lines: 1 }, { lines: 2 }]);
      }),
    ));

  it("fails as its Actor's Queue fails, once its values are taken", () =>
    run(
      Effect.gen(function* () {
        const { app, wire, wired } = yield* tailing;
        const lines = yield* app.root.operations.lines();
        yield* Queue.offer(wire, 'a');
        yield* Queue.fail(wire, new Broken({ at: 1 }));
        yield* settle;
        expect(yield* Queue.take(lines)).toBe('a');
        expect(yield* Effect.flip(Queue.take(lines))).toMatchObject({
          _tag: 'Broken',
          at: 1,
        });
        expect(wired.open).toBe(0);
        expectTypeOf(app.root.operations.lines).returns.toEqualTypeOf<
          Effect.Effect<
            Queue.Dequeue<
              string,
              | { readonly _tag: 'Broken'; readonly at: number }
              | Stopped
              | Cause.Done
            >,
            never,
            Scope.Scope
          >
        >();
      }),
    ));

  it('fails as its Actor fails to open it, and checks the failure', () =>
    run(
      Effect.gen(function* () {
        const failing = (error: unknown) =>
          Effect.gen(function* () {
            const app = yield* scoped(Tail, {
              layer: Layer.succeed(Wire, {
                lines: Effect.fail(error as Broken),
              }),
            });
            const lines = yield* app.root.operations.lines();
            return yield* Effect.exit(Queue.take(lines));
          });
        expect(yield* failing(new Broken({ at: 0 }))).toEqual(
          Exit.fail(new Broken({ at: 0 })),
        );
        const lied = yield* failing('not Broken');
        expect(Exit.isFailure(lied) && String(lied.cause)).toContain(
          'the failure of Operation "lines" does not match its Schema',
        );
      }),
    ));

  it('checks its args', () =>
    run(
      Effect.gen(function* () {
        const { app } = yield* tailing;
        const numbers = yield* app.root.operations.from({
          start: 'one' as unknown as number,
        });
        const refused = yield* Effect.exit(Queue.take(numbers));
        expect(Exit.isFailure(refused) && String(refused.cause)).toContain(
          'the args of Operation "from" does not match its Schema',
        );
      }),
    ));

  it('fails as Stopped when its Runtime stops, dropping what is not taken and letting its Actor go at once', () =>
    run(
      Effect.gen(function* () {
        const { app, wire, wired } = yield* tailing;
        const lines = yield* app.root.operations.lines();
        yield* Queue.offerAll(wire, ['a', 'b', 'c']);
        expect(yield* Queue.take(lines)).toBe('a');
        yield* settle;
        expect(wired.open).toBe(1);
        yield* stop(app);
        yield* settle;
        expect(wired.open).toBe(0);
        expect(yield* Effect.flip(Queue.take(lines))).toBeInstanceOf(Stopped);

        const late = yield* app.root.operations.lines();
        expect(yield* Effect.flip(Queue.take(late))).toBeInstanceOf(Stopped);
        expect(wired.open).toBe(0);
      }),
    ));

  it('lets its Actor go when the Scope of who asked closes', () =>
    run(
      Effect.gen(function* () {
        const { app, wire, wired } = yield* tailing;
        yield* Effect.scoped(
          Effect.gen(function* () {
            const lines = yield* app.root.operations.lines();
            yield* Queue.offerAll(wire, ['a', 'b']);
            expect(yield* Queue.take(lines)).toBe('a');
            expect(wired.open).toBe(1);
          }),
        );
        expect(wired.open).toBe(0);
      }),
    ));
});

describe('self.changes and self.until', () => {
  const Tally = Actor.define('Tally', {
    model: { n: Schema.Number },
    message: { Added: {} },
    operations: {
      seen: { result: Schema.Array(Schema.Number) },
      reaches: { args: { n: Schema.Number }, result: Schema.Number },
      breaks: { result: Schema.Number },
    },
  }).build({
    init: () => ({ model: { n: 0 } }),
    on: { Added: (_, { model }) => ({ model: { n: model.n + 1 } }) },
    operations: {
      seen: (self) =>
        Effect.gen(function* () {
          const changes = yield* Effect.scoped(
            Effect.gen(function* () {
              const changes = yield* self.changes;
              yield* self.send({ _tag: 'Added' });
              yield* self.send({ _tag: 'Added' });
              return yield* Queue.takeAll(changes);
            }),
          );
          return changes.map(({ model }) => model.n);
        }),
      reaches: (self, { n }) =>
        Effect.map(
          self.until(({ model }) => model.n >= n),
          ({ model }) => model.n,
        ),
      breaks: (self) =>
        Effect.map(
          self.until(({ model }) => {
            if (model.n > 0) throw new Error('a broken test');
            return false;
          }),
          ({ model }) => model.n,
        ),
    },
  });

  const Last = Actor.define('Last', {
    model: { finished: Schema.Boolean },
    message: { Finish: {} },
    emits: { Finished: {} },
    operations: { finished: { result: Schema.Boolean } },
  }).build({
    init: () => ({ model: { finished: false } }),
    on: {
      Finish: () => ({ model: { finished: true }, emit: { _tag: 'Finished' } }),
    },
    operations: {
      finished: (self) =>
        Effect.map(
          self.until(({ model }) => model.finished),
          ({ model }) => model.finished,
        ),
    },
  });

  it('keeps every value for a slow reader', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Tally);
        expect(yield* app.root.operations.seen()).toEqual([0, 1, 2]);
      }),
    ));

  it('waits until its test passes, now or at a later change', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Tally);
        expect(yield* app.root.operations.reaches({ n: 0 })).toBe(0);
        const waiting = yield* Effect.forkChild(
          app.root.operations.reaches({ n: 2 }),
        );
        yield* settle;
        app.root.send({ _tag: 'Added' });
        yield* settle;
        expect(waiting.pollUnsafe()).toBeUndefined();
        app.root.send({ _tag: 'Added' });
        app.root.send({ _tag: 'Added' });
        expect(yield* Fiber.join(waiting)).toBe(2);
      }),
    ));

  it('goes on at once, so it answers before an Instance that passed its test can stop', () =>
    run(
      Effect.gen(function* () {
        const Room = Actor.define('Room', {
          model: { tallying: Schema.Boolean },
          message: { Done: {} },
        }).build({
          init: () => ({ model: { tallying: true } }),
          on: { Done: () => ({ model: { tallying: false } }) },
          children: {
            last: Actor.child(Last, {
              while: ({ model }) => model.tallying,
              emits: { Finished: () => ({ _tag: 'Done' }) },
            }),
          },
        });
        const app = yield* scoped(Room);
        const last = app.root.children.last!;
        const waiting = yield* Effect.forkChild(last.operations.finished());
        yield* settle;
        last.send({ _tag: 'Finish' });
        expect(app.root.children.last).toBeUndefined();
        expect(yield* Fiber.join(waiting)).toBe(true);
      }),
    ));

  it('dies with what its test throws, and leaves the Instance running', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Tally);
        const waiting = yield* Effect.forkChild(
          Effect.exit(app.root.operations.breaks()),
        );
        yield* settle;
        expect(app.root.send({ _tag: 'Added' })).toBe('handled');
        const broken = yield* Fiber.join(waiting);
        expect(Exit.isFailure(broken) && String(broken.cause)).toContain(
          'a broken test',
        );
        expect(app.root.model.n).toBe(1);
      }),
    ));
});
