import { Layer, SubscriptionRef } from 'effect';
import { Address } from '../contract/index.ts';

export const fakeAddress = (
  asked: SubscriptionRef.SubscriptionRef<string | null>,
): Layer.Layer<Address> =>
  Layer.succeed(Address, {
    asked: SubscriptionRef.changes(asked),
    drop: SubscriptionRef.set(asked, null),
  });
