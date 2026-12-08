import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { AccountShape } from './shared/index.ts';

export const init: InitOf<typeof AccountShape> = ({ id }) => ({
  model: { id },
  state: { _tag: 'Loading' },
});

export const updates: UpdatesOf<typeof AccountShape> = {
  ComputersListed: ({ computers }) => ({
    state:
      computers.length === 0
        ? { _tag: 'Onboarding' }
        : { _tag: 'Connected', computers },
  }),
};

const unreachable = ({ reason }: { readonly reason: string }) => ({
  state: { _tag: 'Unreachable' as const, reason },
});

export const loadingUpdates: UpdatesOf<typeof AccountShape, 'Loading'> = {
  ComputersUnreachable: unreachable,
};

export const onboardingUpdates: UpdatesOf<typeof AccountShape, 'Onboarding'> = {
  ComputersUnreachable: unreachable,
};

export const unreachableUpdates: UpdatesOf<typeof AccountShape, 'Unreachable'> =
  { ComputersUnreachable: unreachable };
