import { Actor, Runtime } from '@kestack/kabuki';
import { ValueESchema } from '@kestack/std-toolkit/eschema';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { eventually } from '../../write/tests/fixtures.js';

const Motion = Replica.preference('motion', {
  schema: Schema.Literals(['system', 'on', 'off']),
  default: 'system',
});

const Size = Replica.preference('size', {
  schema: Schema.Finite,
  default: 1,
});

const played = <A, E>(
  effect: Effect.Effect<
    A,
    E,
    Effect.Services<typeof Motion.effect.snapshot> | Scope.Scope
  >,
) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(
      Effect.provide(Motion.layer),
      Effect.provide(ReplicaMemory.layer()),
    ),
  );

describe('a preference', () => {
  it('is its default until it is set, each by its own name', () =>
    played(
      Effect.gen(function* () {
        expect(yield* Motion.effect.snapshot).toBe('system');
        yield* Motion.effect.set('on');
        expect(yield* Motion.effect.snapshot).toBe('on');
        expect(yield* Size.effect.snapshot).toBe(1);
      }),
    ));

  it('is its default while what is kept can’t be read, until it is set again', () =>
    played(
      Effect.gen(function* () {
        const Before = Replica.preference('motion', {
          schema: Schema.Boolean,
          default: false,
        });
        yield* Before.effect.set(true);
        expect(yield* Motion.effect.snapshot).toBe('system');
        expect(yield* Before.effect.snapshot).toBe(true);
        yield* Motion.effect.set('off');
        expect(yield* Motion.effect.snapshot).toBe('off');
      }),
    ));

  it('is upgraded from an older version of an evolving schema', () =>
    played(
      Effect.gen(function* () {
        const first = ValueESchema.make('Sound', Schema.Boolean);
        const Old = Replica.preference('sound', {
          schema: first.build().schema,
          default: false,
        });
        const Now = Replica.preference('sound', {
          schema: first
            .evolve('v2', Schema.Literals(['quiet', 'loud']), (isOn) =>
              isOn ? 'loud' : 'quiet',
            )
            .build().schema,
          default: 'quiet',
        });
        yield* Old.effect.set(true);
        expect(yield* Now.effect.snapshot).toBe('loud');
      }),
    ));

  it('is read as data by an Actor, and set by its Command', () =>
    played(
      Effect.gen(function* () {
        const Shape = Actor.define('Settings', {
          requires: Replica.requires(Motion),
          message: { Picked: { to: Motion.data.schema } },
          data: { motion: Motion.data },
        });
        const Settings = Shape.build({
          init: () => ({}),
          data: { motion: Motion.read() },
          on: { Picked: ({ to }) => ({ command: Motion.set(to) }) },
        });
        const { root } = yield* Runtime.scoped(Settings, {
          layer: Motion.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        });
        expect(root.data.motion.value).toBe('system');
        root.send({ _tag: 'Picked', to: 'on' });
        yield* eventually(() => expect(root.data.motion.value).toBe('on'));
      }),
    ));
});
