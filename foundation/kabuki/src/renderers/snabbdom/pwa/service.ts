import { SubscriptionRef } from 'effect';
import { followRef } from '../../../shared/pwa/page/index.ts';
import type { LazyService } from '../../../shared/pwa/page/index.ts';
import type { Part } from '../view/index.ts';

export const serviceIn = <S>(
  part: Part,
  service: LazyService<S>,
): S | undefined => {
  if (!part.settled) return undefined;
  const now = service.now();
  if (now === undefined)
    part.once(service, () => service.start(() => part.drawAgain()));
  return now;
};

export const readRef = <A>(
  part: Part,
  ref: SubscriptionRef.SubscriptionRef<A> | undefined,
  otherwise: A,
): A => {
  if (ref === undefined) return otherwise;
  const value = SubscriptionRef.getUnsafe(ref);
  const follow = part.keep(
    ref,
    () => (changed: () => void) => followRef(ref, changed),
  );
  part.watch(follow, () => SubscriptionRef.getUnsafe(ref) !== value);
  return value;
};
