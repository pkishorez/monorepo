import { computersSeen } from '../../../../../shared/index.ts';
import type { Known } from '../../../../../shared/index.ts';
import { yourApps } from '../../../shared/index.ts';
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

export const openedApp = (page: Opened) => {
  const { at } = page.props;
  return at._tag === 'App'
    ? yourApps(page).filter(({ id }) => id === at.app)
    : [];
};

export const onlyComputer = (known: Known) => {
  const [first, ...others] = computersSeen(known);
  return first === undefined || others.length > 0 ? null : first.computerId;
};

export const computerReach = (known: Known, computerId: string) => {
  const status = computersSeen(known).find(
    (computer) => computer.computerId === computerId,
  )?.status;
  return status?._tag === 'Online'
    ? { address: status.address, key: status.key }
    : null;
};
