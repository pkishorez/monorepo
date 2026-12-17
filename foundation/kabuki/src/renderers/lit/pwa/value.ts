import { SubscriptionRef } from 'effect';
import { followRef } from '../../../shared/pwa/page/index.ts';
import type { LazyService } from '../../../shared/pwa/page/index.ts';
import type { Follow, Self } from '../view/index.ts';

export interface PageValue<T> {
  readonly now: () => T;
  readonly set: (next: T) => void;
  readonly follow: Follow;
}

export const pageValue = <T>(first: T): PageValue<T> => {
  let value = first;
  const heard = new Set<() => void>();
  return {
    now: () => value,
    set: (next) => {
      value = next;
      for (const hear of heard) hear();
    },
    follow: (changed) => {
      heard.add(changed);
      return () => void heard.delete(changed);
    },
  };
};

const follows = new WeakMap<object, Follow>();

const followOf = (what: object, make: () => Follow): Follow => {
  let follow = follows.get(what);
  if (!follow) follows.set(what, (follow = make()));
  return follow;
};

export const readService = <S>(
  self: Self,
  service: LazyService<S>,
): S | undefined =>
  self.place.read(
    [followOf(service, () => (changed) => service.start(changed))],
    service.now,
    () => undefined,
  );

export const readRef = <A>(
  self: Self,
  ref: SubscriptionRef.SubscriptionRef<A> | undefined,
  fallback: A,
): A =>
  ref === undefined
    ? fallback
    : self.place.read(
        [followOf(ref, () => (changed) => followRef(ref, changed))],
        () => SubscriptionRef.getUnsafe(ref),
        () => fallback,
      );
