import { readEncoded } from '../shared/model/index.js';
import { it, describe, expect } from '@effect/vitest';
import { Effect, Schema } from 'effect';
import { ESchema } from '../eschema/index.js';
import { EntityESchema } from '../entity-eschema/index.js';

describe('ESchema', () => {
  describe('Adoption', () => {
    describe('Plain to evolving schema', () => {
      describe('top-level adoption', () => {
        it.effect('unstamped legacy row folds forward from v1 to latest', () =>
          Effect.gen(function* () {
            const User = ESchema.make('User', { name: Schema.String })
              .evolve(
                'v2',
                { name: Schema.String, email: Schema.String },
                (p) => ({
                  ...p,
                  email: 'unknown@example.com',
                }),
              )
              .evolve(
                'v3',
                {
                  name: Schema.String,
                  email: Schema.String,
                  verified: Schema.Boolean,
                },
                (p) => ({ ...p, verified: false }),
              )
              .build();

            const decoded = yield* readEncoded(User, { name: 'Bob' });

            expect(decoded).toEqual({
              name: 'Bob',
              email: 'unknown@example.com',
              verified: false,
            });
          }),
        );

        it.effect('unstamped that does not match v1 fails loudly', () =>
          Effect.gen(function* () {
            const User = ESchema.make('User', { name: Schema.String })
              .evolve(
                'v2',
                { name: Schema.String, age: Schema.Finite },
                (p) => ({
                  ...p,
                  age: 0,
                }),
              )
              .build();

            const error = yield* Effect.flip(readEncoded(User, { name: 123 }));
            expect(error.message).toBe('Decode failed');
          }),
        );

        it.effect(
          'no-op until evolved: unstamped == latest on a v1-only schema',
          () =>
            Effect.gen(function* () {
              const User = ESchema.make('User', {
                name: Schema.String,
              }).build();

              const decoded = yield* readEncoded(User, { name: 'Bob' });
              expect(decoded).toEqual({ name: 'Bob' });
            }),
        );
      });

      describe('adoption under composition', () => {
        const Address = ESchema.make('Address', {
          street: Schema.String,
          city: Schema.String,
        })
          .evolve(
            'v2',
            {
              street: Schema.String,
              city: Schema.String,
              country: Schema.String,
            },
            (p) => ({ ...p, country: 'US' }),
          )
          .build();

        it.effect(
          'unstamped nested value folds forward through its own chain (parent stamped)',
          () =>
            Effect.gen(function* () {
              const Order = EntityESchema.make('Order', 'id', {
                customer: Schema.String,
                shippingAddress: Address.schema,
              }).build();

              const decoded = yield* readEncoded(Order, {
                _v: 'v1',
                id: 'o1',
                customer: 'Alice',
                shippingAddress: { street: '123 Main', city: 'NYC' },
              });

              expect(decoded).toEqual({
                id: 'o1',
                customer: 'Alice',
                shippingAddress: {
                  street: '123 Main',
                  city: 'NYC',
                  country: 'US',
                },
              });
            }),
        );

        it.effect(
          'non-isolation: nested evolution changes parent output without parent version change',
          () =>
            Effect.gen(function* () {
              const Order = EntityESchema.make('Order', 'id', {
                shippingAddress: Address.schema,
              }).build();

              const decoded = yield* readEncoded(Order, {
                _v: 'v1',
                id: 'o1',
                shippingAddress: { street: '1 A St', city: 'LA' },
              });

              expect(decoded.shippingAddress).toEqual({
                street: '1 A St',
                city: 'LA',
                country: 'US',
              });
            }),
        );

        it.effect(
          'whole-tree pre-adoption: both parent and nested value are unstamped',
          () =>
            Effect.gen(function* () {
              const Order = EntityESchema.make('Order', 'id', {
                customer: Schema.String,
                shippingAddress: Address.schema,
              })
                .evolve(
                  'v2',
                  {
                    customer: Schema.String,
                    shippingAddress: Address.schema,
                    priority: Schema.Boolean,
                  },
                  (p) => ({ ...p, priority: false }),
                )
                .build();

              const decoded = yield* readEncoded(Order, {
                id: 'o1',
                customer: 'Alice',
                shippingAddress: { street: '123 Main', city: 'NYC' },
              });

              expect(decoded).toEqual({
                id: 'o1',
                customer: 'Alice',
                shippingAddress: {
                  street: '123 Main',
                  city: 'NYC',
                  country: 'US',
                },
                priority: false,
              });
            }),
        );

        it.effect(
          'array of nested values at mixed adoption vintages decode independently',
          () =>
            Effect.gen(function* () {
              const Order = EntityESchema.make('Order', 'id', {
                addresses: Schema.Array(Address.schema),
              }).build();

              const decoded = yield* readEncoded(Order, {
                _v: 'v1',
                id: 'o1',
                addresses: [
                  { street: 'legacy', city: 'NYC' },
                  { _v: 'v2', street: 'new', city: 'LA', country: 'CA' },
                ],
              });

              expect(decoded.addresses).toEqual([
                { street: 'legacy', city: 'NYC', country: 'US' },
                { street: 'new', city: 'LA', country: 'CA' },
              ]);
            }),
        );

        it.effect(
          'nested unstamped that does not match nested v1 fails loudly',
          () =>
            Effect.gen(function* () {
              const Order = EntityESchema.make('Order', 'id', {
                shippingAddress: Address.schema,
              }).build();

              const error = yield* Effect.flip(
                readEncoded(Order, {
                  _v: 'v1',
                  id: 'o1',
                  shippingAddress: { street: 123, city: 'NYC' },
                }),
              );
              expect(error.message).toBe('Decode failed');
            }),
        );
      });
    });
  });
});
