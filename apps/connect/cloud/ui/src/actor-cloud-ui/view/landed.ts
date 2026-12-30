import type { InstanceOf } from '@kestack/kabuki/types';
import type { CloudUiShape } from '../shape.ts';

type State = InstanceOf<typeof CloudUiShape>['state'];

export const isLanded = (
  state: State,
): state is Extract<
  State,
  { readonly _tag: 'Checking' | 'Unchecked' | 'SignedOut' | 'SigningIn' }
> => {
  switch (state._tag) {
    case 'Checking':
      return state.isNew;
    case 'Unchecked':
    case 'SignedOut':
    case 'SigningIn':
      return true;
    default:
      return false;
  }
};
