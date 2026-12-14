import { Effect, Layer, Redacted, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { KeyInfo } from '@kestack/connect-plugin-contract/shared';
import { Secrets } from '../contract/index.js';

const Kept = Schema.Struct({ info: KeyInfo, value: Schema.String });

export const SecretsState = Schema.Struct({
  keys: Schema.Record(Schema.String, Kept),
  at: Schema.Finite,
});

export const secrets = Fake.make({
  name: 'secrets',
  state: SecretsState,
  initial: { keys: {}, at: 0 },
  controls: {
    KeyChecked: Fake.control(
      SecretsState,
      Schema.Struct({
        name: Schema.String,
        checked: Schema.Literals(['good', 'bad']),
      }),
      ({ name, checked }, state) =>
        SubscriptionRef.update(state, (now) => {
          const held = now.keys[name];
          return held === undefined
            ? now
            : {
                ...now,
                keys: {
                  ...now.keys,
                  [name]: { ...held, info: { ...held.info, checked } },
                },
              };
        }),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Secrets,
      Secrets.of({
        get: (name) =>
          Effect.map(SubscriptionRef.get(state), (now) => {
            const held = now.keys[name];
            return held === undefined ? null : Redacted.make(held.value);
          }),
        set: (name, value) =>
          SubscriptionRef.modify(state, (now) => {
            const given = Redacted.value(value);
            const info: KeyInfo = {
              name,
              last4: given.slice(-4),
              checked: 'unchecked',
              setAt: now.at + 1,
            };
            return [
              info,
              {
                at: now.at + 1,
                keys: { ...now.keys, [name]: { info, value: given } },
              },
            ];
          }),
        remove: (name) =>
          SubscriptionRef.update(state, (now) => {
            const { [name]: _, ...keys } = now.keys;
            return { ...now, keys };
          }),
        list: Effect.map(SubscriptionRef.get(state), (now) =>
          Object.values(now.keys)
            .map(({ info }) => info)
            .sort((a, b) => a.name.localeCompare(b.name)),
        ),
      }),
    ),
});

export type SecretsState = typeof SecretsState.Type;
