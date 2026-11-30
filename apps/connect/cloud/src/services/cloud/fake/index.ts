import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Cloud } from '../contract/index.ts';

const NetworkState = Schema.Struct({ cloudDown: Schema.Boolean });

let down = false;

export const network = Fake.make({
  name: 'network',
  state: NetworkState,
  initial: { cloudDown: false },
  controls: {
    SetCloudDown: Fake.control(
      NetworkState,
      Schema.Struct({ down: Schema.Boolean }).annotate({
        description:
          'Makes Connect Cloud unreachable from this tab while down is true: every call the App makes to it fails, while the browser stays online. Taking the browser offline does the same.',
      }),
      ({ down: now }, state) =>
        Effect.andThen(
          Effect.sync(() => {
            down = now;
          }),
          SubscriptionRef.set(state, { cloudDown: now }),
        ),
    ),
  },
  layer: () => Layer.empty,
});

export class CloudUnreachable extends Schema.TaggedError<CloudUnreachable>()(
  'CloudUnreachable',
  {},
) {}

const unreachable = () =>
  down || (typeof navigator !== 'undefined' && !navigator.onLine);

export const reachableOnly = (cloud: Cloud['Service']): Cloud['Service'] =>
  new Proxy(cloud, {
    get: (target, name, receiver) => {
      const call: unknown = Reflect.get(target, name, receiver);
      return typeof call !== 'function'
        ? call
        : (...args: ReadonlyArray<unknown>) =>
            Effect.suspend(() =>
              unreachable()
                ? Effect.fail(new CloudUnreachable())
                : (
                    call as (
                      ...given: ReadonlyArray<unknown>
                    ) => Effect.Effect<unknown>
                  )(...args),
            );
    },
  });
