import type { InstanceOf } from '@kestack/kabuki/types';
import type { AccountsShape } from './shape.js';

export type Shown =
  | { readonly _tag: 'Still' }
  | { readonly _tag: 'NotOpenedYet' }
  | { readonly _tag: 'Open'; readonly account: string }
  | { readonly _tag: 'Clearing'; readonly failed: string | null };

export const shownOf = ({
  state,
  model,
}: Pick<InstanceOf<typeof AccountsShape>, 'state' | 'model'>): Shown => {
  switch (state._tag) {
    case 'Open':
      return { _tag: 'Open', account: state.account };
    case 'Clearing':
      return { _tag: 'Clearing', failed: null };
    case 'ClearFailed':
      return { _tag: 'Clearing', failed: state.why };
    default:
      return model.waited || model.reach._tag !== 'Answers'
        ? { _tag: 'NotOpenedYet' }
        : { _tag: 'Still' };
  }
};
