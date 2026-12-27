import { computersSeen } from '../../../../../shared/index.ts';
import type { Known } from '../../../../../shared/index.ts';
import type { Place } from '../../../shared/index.ts';

interface Opened extends Known {
  readonly props: { readonly at: Place };
}

export const openedComputer = (page: Opened) => {
  const { at } = page.props;
  return at._tag === 'Computer'
    ? computersSeen(page).filter(
        ({ computerId }) => computerId === at.computerId,
      )
    : [];
};
