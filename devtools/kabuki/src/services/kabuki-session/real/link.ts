import { Effect, SubscriptionRef } from 'effect';
import type { Stream } from 'effect';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { Link } from '../../../server/rpc/session/contract/index.ts';

const OFF: Link = { status: 'off', name: null, devtools: null };

interface Linked {
  readonly changes: Stream.Stream<Link>;
  readonly tell: (link: Partial<Link>) => void;
}

const links = new WeakMap<AppRuntime, Linked>();

export const linkOf = (app: AppRuntime): Linked => {
  const kept = links.get(app);
  if (kept) return kept;
  const now = Effect.runSync(SubscriptionRef.make(OFF));
  const made: Linked = {
    changes: SubscriptionRef.changes(now),
    tell: (link) =>
      Effect.runSync(
        SubscriptionRef.update(now, (before) => ({ ...before, ...link })),
      ),
  };
  links.set(app, made);
  return made;
};
