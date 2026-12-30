import { Effect, FileSystem, Layer, Schema, SubscriptionRef } from 'effect';
import type { Context } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Tool } from '../../../rpc/library/contract/index.ts';
import { ToolGone } from '../../programs/contract/index.ts';

const State = Schema.Struct({
  held: Schema.NullOr(Schema.String),
  breaks: Schema.NullOr(Schema.String),
  gone: Schema.NullOr(
    Schema.Struct({
      tool: Tool,
      state: Schema.Literals(['Missing', 'SignedOut']),
    }),
  ),
  asked: Schema.Array(Schema.String),
});

type Now = typeof State.Type;

const press = (description: string, to: Partial<Now>) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const passing =
  (state: SubscriptionRef.SubscriptionRef<Now>) =>
  <E>(call: string, broken: (why: string) => E) =>
    Effect.gen(function* () {
      yield* SubscriptionRef.update(state, (now) => ({
        ...now,
        asked: [...now.asked, call],
      }));
      const { breaks, gone } = yield* Fake.until(
        state,
        ({ held }) => held !== call,
      );
      if (gone !== null) return yield* new ToolGone(gone);
      if (breaks !== null) return yield* Effect.fail(broken(breaks));
    });

export type Pass = ReturnType<typeof passing>;

export type Write = (
  path: string,
  content: string | Uint8Array,
) => Effect.Effect<void>;

export const gated = <const Name extends string, Id, S>({
  name,
  service,
  make,
}: {
  readonly name: Name;
  readonly service: Context.Key<Id, S>;
  readonly make: (pass: Pass, write: Write) => S;
}) =>
  Fake.make({
    name,
    state: State,
    initial: { held: null, breaks: null, gone: null, asked: [] },
    controls: {
      Break: Fake.control(
        State,
        Schema.Struct({ why: Schema.String }).annotate({
          description: 'Fails every call from now on, saying why.',
        }),
        ({ why }, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, breaks: why })),
      ),
      LoseTool: Fake.control(
        State,
        Schema.Struct({
          tool: Tool,
          state: Schema.Literals(['Missing', 'SignedOut']),
        }).annotate({
          description: 'Takes away the program every call from now on needs.',
        }),
        (gone, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, gone })),
      ),
      Mend: press('Lets every call work again.', { breaks: null, gone: null }),
      Hold: Fake.control(
        State,
        Schema.Struct({ call: Schema.String }).annotate({
          description: 'Keeps every call of this name waiting, until let go.',
        }),
        ({ call }, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, held: call })),
      ),
      LetGo: press('Answers the calls held, and at once again.', {
        held: null,
      }),
    },
    layer: (state) =>
      Layer.effect(service)(
        Effect.map(FileSystem.FileSystem, ({ writeFile, writeFileString }) =>
          make(passing(state), (path, content) =>
            Effect.orDie(
              typeof content === 'string'
                ? writeFileString(path, content)
                : writeFile(path, content),
            ),
          ),
        ),
      ),
  });
