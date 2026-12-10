import { Effect, SubscriptionRef } from 'effect';
import { useEffect } from 'react';
import { usePwa } from '@kestack/web-platform/pwa';
import type { Build, Update } from '../contract/index.ts';

export interface Reported {
  readonly running: Build;
  readonly update: Update;
  readonly apply: () => Promise<void>;
}

export const reported = Effect.runSync(
  SubscriptionRef.make<Reported | null>(null),
);

export function PwaReport() {
  const { status, version, applyUpdate } = usePwa();
  useEffect(() => {
    Effect.runSync(
      SubscriptionRef.set(reported, {
        running: { commit: version.commit, at: version.builtAt },
        update: status._tag,
        apply: applyUpdate,
      }),
    );
  }, [status._tag, version.commit, version.builtAt, applyUpdate]);
  return null;
}
