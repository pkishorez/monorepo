import { Context, Effect, Layer, Option, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Actor, Stopped } from '../public.ts';
import type { LiveInstance, Sent } from '../runtime/index.ts';
import { run, scoped, settle, timed } from './fixtures.ts';

const Job = Actor.define('Job', {
  model: Schema.Struct({ sent: Schema.Array(Schema.String) }),
  state: Schema.TaggedUnion({ Waiting: {}, Going: {}, Done: {} }),
  message: Schema.TaggedUnion({
    Went: {},
    Finished: {},
    Noted: { sent: Schema.String },
  }),
}).build({
  init: () => ({ model: { sent: [] }, state: { _tag: 'Waiting' } }),
  on: {
    Noted: ({ sent }, { model }) => ({
      model: { sent: [...model.sent, sent] },
    }),
  },
  workers: {
    watch: {
      run: (self) =>
        Effect.gen(function* () {
          yield* Effect.sleep('10 millis');
          const ignored = yield* self.send({ _tag: 'Finished' });
          yield* self.send({ _tag: 'Noted', sent: ignored });
          const done = yield* self.until(({ state }) => state._tag === 'Done');
          yield* self.send({ _tag: 'Noted', sent: done.state._tag });
        }),
    },
  },
  states: {
    Waiting: { on: { Went: () => ({ state: { _tag: 'Going' } }) } },
    Going: { on: { Finished: () => ({ state: { _tag: 'Done' } }) } },
  },
});

describe("a Worker's self", () => {
  it('says what became of a Message it Sent, and waits `until` what it holds passes a test', () =>
    timed(
      Effect.gen(function* () {
        const app = yield* scoped(Job);
        yield* settle;
        yield* TestClock.adjust('10 millis');
        expect(app.root.model.sent).toEqual(['ignored']);
        app.root.send({ _tag: 'Went' });
        app.root.send({ _tag: 'Finished' });
        yield* settle;
        expect(app.root.model.sent).toEqual(['ignored', 'Done']);
      }),
    ));

  it('bounds `until` with `Effect.timeout`, on the Runtime’s clock', () =>
    timed(
      Effect.gen(function* () {
        const Patient = Actor.define('Patient', {
          state: Schema.TaggedUnion({ Waiting: {}, Ready: {}, GaveUp: {} }),
          message: Schema.TaggedUnion({ Readied: {}, TimedOut: {} }),
        }).build({
          init: () => ({ state: { _tag: 'Waiting' } }),
          workers: {
            wait: {
              while: ({ state }) => state._tag === 'Waiting',
              run: (self) =>
                self
                  .until(({ state }) => state._tag === 'Ready')
                  .pipe(
                    Effect.timeoutOption('1 second'),
                    Effect.flatMap((ready) =>
                      Option.isNone(ready)
                        ? self.send({ _tag: 'TimedOut' })
                        : Effect.void,
                    ),
                  ),
            },
          },
          states: {
            Waiting: {
              on: {
                Readied: () => ({ state: { _tag: 'Ready' } }),
                TimedOut: () => ({ state: { _tag: 'GaveUp' } }),
              },
            },
          },
        });
        const app = yield* scoped(Patient);
        yield* settle;
        yield* TestClock.adjust('999 millis');
        expect(app.root._tag).toBe('Waiting');
        yield* TestClock.adjust('1 millis');
        yield* settle;
        expect(app.root._tag).toBe('GaveUp');
      }),
    ));
});

class Gate extends Context.Service<
  Gate,
  { readonly open: Effect.Effect<readonly [Sent, string]> }
>()('test/Gate') {}

const Visitor = Actor.define('Visitor', {
  requires: [Gate],
  model: Schema.Struct({ saw: Schema.String }),
  message: Schema.TaggedUnion({ Saw: { saw: Schema.String } }),
}).build({
  init: () => ({ model: { saw: '' } }),
  on: { Saw: ({ saw }) => ({ model: { saw } }) },
  workers: {
    enter: {
      run: (self) =>
        Effect.gen(function* () {
          yield* Effect.sleep('10 millis');
          const [sent, tag] = yield* (yield* Gate).open;
          yield* self.send({ _tag: 'Saw', saw: `${sent} ${tag}` });
        }),
    },
  },
});

const Keeper = Actor.define('Keeper', {
  state: Schema.TaggedUnion({ Shut: {}, Open: {} }),
  message: Schema.TaggedUnion({ Opened: {} }),
}).build({
  init: () => ({ state: { _tag: 'Shut' } }),
  provides: {
    capabilities: [Gate],
    layer: (self) =>
      Layer.succeed(Gate, {
        open: Effect.gen(function* () {
          const sent = yield* self.send({ _tag: 'Opened' });
          const open = yield* self.until(({ state }) => state._tag === 'Open');
          return [sent, open.state._tag] as const;
        }),
      }),
  },
  children: { visitor: Actor.child(Visitor) },
  states: { Shut: { on: { Opened: () => ({ state: { _tag: 'Open' } }) } } },
});

describe("a Provide's self", () => {
  it('Sends, says what became of it, and waits `until`', () =>
    timed(
      Effect.gen(function* () {
        const app = yield* scoped(Keeper);
        yield* settle;
        yield* TestClock.adjust('10 millis');
        yield* settle;
        expect(app.root._tag).toBe('Open');
        expect(app.root.children.visitor.model.saw).toBe('handled Open');
      }),
    ));
});

const Chat = Actor.define('Chat', {
  model: Schema.Struct({ said: Schema.Array(Schema.String) }),
  message: Schema.TaggedUnion({ Said: { text: Schema.String } }),
  operations: {
    say: { args: { text: Schema.String }, result: Schema.Number },
  },
}).build({
  init: () => ({ model: { said: [] } }),
  on: {
    Said: ({ text }, { model }) => ({ model: { said: [...model.said, text] } }),
  },
  operations: {
    say: (self, { text }) =>
      Effect.gen(function* () {
        yield* self.send({ _tag: 'Said', text });
        const held = yield* self.until(({ model }) =>
          model.said.includes(text),
        );
        return held.model.said.length;
      }),
  },
});

const Note = Actor.define('Note', {}).build({});

const Chats = Actor.define('Chats', {
  model: Schema.Struct({ ids: Schema.Array(Schema.String) }),
  state: Schema.TaggedUnion({ Closed: {}, Open: {} }),
  message: Schema.TaggedUnion({
    Removed: { id: Schema.String },
    Opened: {},
  }),
}).build({
  init: () => ({ model: { ids: ['a', 'b/c'] }, state: { _tag: 'Closed' } }),
  children: { chats: Actor.child(Chat, { each: ({ model }) => model.ids }) },
  on: {
    Removed: ({ id }, { model }) => ({
      model: { ids: model.ids.filter((each) => each !== id) },
    }),
    Opened: () => ({ state: { _tag: 'Open' } }),
  },
  states: {
    Open: {
      children: { notes: Actor.child(Note, { each: () => ['n'] }) },
    },
  },
});

describe('child(slot, key)', () => {
  it('reaches a keyed Child by its key, typed, and none once it is gone', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Chats);
        const b = app.root.child('chats', 'b/c');
        expect(b?.key).toBe('b/c');
        expect(b?.address).toBe(app.root.children.chats[1]!.address);
        expectTypeOf(b).toEqualTypeOf<
          (LiveInstance<typeof Chat> & { readonly key: string }) | undefined
        >();
        expect(app.root.child('chats', 'z')).toBeUndefined();
        app.root.send({ _tag: 'Removed', id: 'b/c' });
        expect(app.root.child('chats', 'b/c')).toBeUndefined();
        expect(b?.stopped).toBe(true);
      }),
    ));

  it('reaches a slot written in a State only while in it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Chats);
        expect(app.root.child('notes', 'n')).toBeUndefined();
        app.root.send({ _tag: 'Opened' });
        expect(app.root.child('notes', 'n')?.key).toBe('n');
        // @ts-expect-error only `each` slots have keys
        app.root.child('nothing', 'n');
      }),
    ));

  it('lets code outside the tree ask a keyed Child an Operation and wait for its answer', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Chats);
        const chat = app.root.child('chats', 'a');
        if (!chat) return yield* Effect.die('no chat a');
        expect(yield* Effect.orDie(chat.operations.say({ text: 'hi' }))).toBe(
          1,
        );
        app.root.send({ _tag: 'Removed', id: 'a' });
        const failed = yield* Effect.orDie(
          Effect.flip(chat.operations.say({ text: 'x' })),
        );
        expect(failed).toBeInstanceOf(Stopped);
      }),
    ));
});
