import { computersSeen } from '../../../../../shared/index.ts';
import type { Known } from '../../../../../shared/index.ts';
import type { Place } from '../../../shared/index.ts';

export const computerOpened = (
  computers: Known & { readonly props: { readonly at: Place } },
) => {
  const { at } = computers.props;
  return at._tag === 'Computer'
    ? computersSeen(computers)
        .filter(({ computerId }) => computerId === at.computerId)
        .map((computer) => ({ computer, agent: at.agent }))
    : [];
};
