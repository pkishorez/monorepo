import {
  Context,
  Data,
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Schema,
  Stream,
} from 'effect';
import type { Scope } from 'effect';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Actor, Command } from '../index.ts';
import { Stopped } from '../runtime/index.ts';
import {
  line,
  run as runNever,
  settle,
  stop,
  scoped,
  send,
} from './fixtures.ts';

/** The core's `run`, for a test whose Effect may fail: a failure fails the test. */
const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  runNever(Effect.orDie(effect));

/*
 * Operations: what code outside the tree asks an Instance to do, and the
 * answer it gets. Declared in `define`, with what each is asked with and
 * answers, one value or a stream, and how it fails; answered at the top or
 * in a State; typed on the live Instance by the State it is in. One reads
 * its Instance, Sends it Messages and waits `until` what it holds passes a
 * test.
 */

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
  },
  states: {
    Open: {
      operations: {
        peers: () => Effect.flatMap(Probe, (probe) => probe.peers),
        openFor: (self) =>
          Effect.gen(function* () {
            const { state } = yield* self.get;
            if (state._tag !== 'Open') return yield* new Closed();
            return (yield* self.now) - state.since;
          }),
      },
    },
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
        // Args written as a whole Schema are that Schema's type.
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

  it("is on the type only in its State, and runs with the Actor's Capabilities", () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(SocketLive, { layer: ProbeLive });
        const socket = running.root;
        expectTypeOf(socket.operations).not.toHaveProperty('peers');
        if (socket._tag === 'Closed') {
          expectTypeOf(socket.operations).not.toHaveProperty('peers');
          expectTypeOf(socket.operations).toHaveProperty('url');
        }
        expect(Object.keys(socket.operations)).toEqual([
          'url',
          'sentOver',
          'sentAtLeast',
        ]);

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

  it('fails as Stopped once its State is left, though the Instance lives on', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(SocketLive, { layer: ProbeLive });
        const socket = running.root;
        socket.send({ _tag: 'Opened' });
        const open = running.root;
        if (open._tag !== 'Open') throw new Error('not Open');
        const peers = open.operations.peers;
        socket.send({ _tag: 'Dropped' });
        expect(open.stopped).toBe(false);
        const refused = yield* Effect.flip(peers());
        expect(refused).toBeInstanceOf(Stopped);
        expect(refused).toMatchObject({
          instance: 'Socket',
          operation: 'peers',
        });
        // Open again: the same Instance answers once more.
        socket.send({ _tag: 'Opened' });
        expect(yield* peers()).toEqual(['b', 'c']);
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

  it('goes on when its State is left while it answers: the State says only when it may start', () =>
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

  it('is cancelled when a Snapshot followed starts the app over, though its Instance keeps its Address', () =>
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
        yield* Effect.promise(() =>
          running.follow(running.snapshot, { restart: true }),
        );
        expect(open.stopped).toBe(false);
        expect((yield* Fiber.join(asking))._tag).toBe('Stopped');
        // Were it still running, this would answer it.
        yield* Deferred.succeed(hold, []);
      }),
    ));

  it('goes on being answered through a Snapshot followed, whether it keeps its State or not', () =>
    run(
      Effect.gen(function* () {
        let hold = yield* Deferred.make<ReadonlyArray<string>>();
        const running = yield* scoped(SocketLive, {
          layer: Layer.succeed(Probe, {
            peers: Effect.suspend(() => Deferred.await(hold)),
          }),
        });
        const socket = running.root;
        const closed = running.snapshot;
        socket.send({ _tag: 'Opened' });
        const opened = running.snapshot;
        const open = running.root;
        if (open._tag !== 'Open') throw new Error('not Open');

        // Still Open in the Snapshot followed, with other data: the level it is asked at has not ended.
        const kept = yield* Effect.forkChild(open.operations.peers());
        yield* settle;
        socket.send({ _tag: 'Sent' });
        yield* Effect.promise(() => running.follow(opened));
        expect(running.snapshot).toBe(opened);
        yield* settle;
        expect(kept.pollUnsafe()).toBeUndefined();
        yield* Deferred.succeed(hold, ['d']);
        expect(yield* Fiber.join(kept)).toEqual(['d']);

        // Closed in the next one: the State is left, and its Operation goes on.
        hold = yield* Deferred.make<ReadonlyArray<string>>();
        const left = yield* Effect.forkChild(open.operations.peers());
        yield* settle;
        yield* Effect.promise(() => running.follow(closed));
        yield* settle;
        expect(left.pollUnsafe()).toBeUndefined();
        yield* Deferred.succeed(hold, ['e']);
        expect(yield* Fiber.join(left)).toEqual(['e']);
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

    /** A Room whose Bulb is answering `glow`, held until `hold` is done. */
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

  it('may not be written twice, at the top and in a State', () => {
    expect(() =>
      Actor.define('Twice', {
        state: Schema.TaggedUnion({ A: {}, B: {} }),
        operations: { same: { result: Schema.Number } },
      }).build({
        init: () => ({ state: { _tag: 'A' } }),
        operations: { same: () => Effect.succeed(1) },
        states: {
          A: { operations: { same: () => Effect.succeed(2) } },
        },
      }),
    ).toThrow('Operation "same" is written twice');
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
      titles: (self) =>
        Stream.map(self.changes, ({ model }) => model.title).pipe(
          Stream.changes,
        ),
      lying: () => Stream.make('a', 42 as unknown as string),
    },
    states: {
      Idle: {
        on: {
          Rename: ({ title }) => ({
            state: { _tag: 'Saving', title },
            command: save({ title }),
          }),
        },
        operations: {
          rename: (self, { title }) =>
            Effect.gen(function* () {
              yield* self.send({ _tag: 'Rename', title });
              const done = yield* self.until(
                ({ state }) => state._tag !== 'Saving',
              );
              if (done.state._tag === 'Failed')
                return yield* new Refused({ reason: done.state.reason });
              return done.model.title;
            }),
        },
      },
      Saving: {
        operations: {
          nudge: (self) => self.send({ _tag: 'Rename', title: 'again' }),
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
        if (doc._tag !== 'Idle') throw new Error('not Idle');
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

  it('fails with the failure `define` names, and the History keeps what it Sent, from it', () =>
    run(
      Effect.gen(function* () {
        const running = yield* scoped(DocLive, {
          layer: storing(Effect.succeed(false)),
        });
        const doc = running.root;
        if (doc._tag !== 'Idle') throw new Error('not Idle');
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
        // Saving has no rule for Rename.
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
          Stream.Stream<string, Stopped>
        >();
        const seen: Array<string> = [];
        const following = yield* Effect.forkChild(
          Effect.flip(
            Stream.runForEach(doc.operations.titles(), (title) =>
              Effect.sync(() => void seen.push(title)),
            ),
          ),
        );
        yield* settle;
        if (doc._tag !== 'Idle') throw new Error('not Idle');
        yield* doc.operations.rename({ title: 'Plan' });
        yield* settle;
        expect(seen).toEqual(['Untitled', 'Plan']);
        yield* stop(running);
        expect(yield* Fiber.join(following)).toBeInstanceOf(Stopped);

        const lying = yield* Effect.exit(
          Stream.runCollect(
            (yield* scoped(DocLive, {
              layer: storing(Effect.succeed(true)),
            })).root.operations.lying(),
          ),
        );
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
