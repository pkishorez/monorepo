import type { InstanceOf } from '@kestack/kabuki/types';
import type { Release } from '../../../../replica/index.ts';
import type { ConnectScreenShape } from '../shape.ts';

type Seen = Pick<InstanceOf<typeof ConnectScreenShape>, 'data' | 'state'>;

export const releaseSeen = ({ data }: Pick<Seen, 'data'>) => {
  const read = data.release.value;
  return read._tag === 'Pending' ? null : read.value;
};

const releaseError = ({ data }: Pick<Seen, 'data'>) => {
  const read = data.release.value;
  return read._tag === 'Failure' ? read.error : null;
};

const releaseProblem = (seen: Pick<Seen, 'data'>) =>
  releaseError(seen)?.message ?? null;

export const whichIn = (release: Release | null) => {
  const connect = release?.connect ?? null;
  return connect === null
    ? null
    : `${connect.ui.sha256} ${connect.serverSha256}`;
};

export const whichConnect = (seen: Pick<Seen, 'data'>) =>
  whichIn(releaseSeen(seen));

const hasNoComputer = (seen: Pick<Seen, 'data'>) =>
  releaseSeen(seen)?.connect === null;

export const hasNothingToOpen = (seen: Pick<Seen, 'data'>) =>
  hasNoComputer(seen) ||
  (whichConnect(seen) === null && releaseProblem(seen) !== null);

export const hasMoved = (seen: Seen) =>
  seen.state._tag === 'Shown' && whichConnect(seen) !== seen.state.which;

export const accountsNow = ({
  props: { account, accounts, switchingTo, problem },
}: Pick<InstanceOf<typeof ConnectScreenShape>, 'props'>) => ({
  account,
  accounts,
  switchingTo,
  problem,
});

export const screen = (seen: Seen) => {
  const { state } = seen;
  if (state._tag === 'Updating' || hasMoved(seen))
    return { _tag: 'Updating' } as const;
  if (state._tag === 'Resetting') return { _tag: 'Resetting' } as const;
  if (hasNoComputer(seen))
    return { _tag: 'FirstComputer', why: releaseProblem(seen) } as const;
  const which = whichConnect(seen);
  if (which === null) {
    const why = releaseProblem(seen);
    return why === null
      ? ({ _tag: 'Opening' } as const)
      : ({ _tag: 'Failed', why, hasUpdate: false } as const);
  }
  if (state._tag === 'Opening' || state.which !== which)
    return { _tag: 'Opening' } as const;
  switch (state._tag) {
    case 'Shown':
      return { _tag: 'Shown' } as const;
    case 'Broken':
      return {
        _tag: 'Broken',
        why: state.why,
        notReset: state.notReset,
      } as const;
    case 'Failed':
      return {
        _tag: 'Failed',
        why: state.why,
        hasUpdate: releaseSeen(seen)?.hasUpdate ?? false,
      } as const;
  }
};

export const loadingLine = (seen: Seen) => {
  switch (screen(seen)._tag) {
    case 'Opening':
      return 'Opening Connect';
    case 'Updating':
      return 'Updating Connect';
    default:
      return null;
  }
};

export const openingStep = (seen: Seen) => {
  const now = screen(seen);
  if (
    now._tag === 'Failed' &&
    whichConnect(seen) === null &&
    releaseError(seen)?._tag === 'CloudUnreachable'
  )
    return 'away';
  if (now._tag !== 'Opening') return 'ready';
  if (whichConnect(seen) === null) return 'finding';
  return seen.state._tag === 'Opening' && seen.state.getting !== null
    ? 'getting'
    : 'opening';
};

export const openingPart = ({ state }: Seen) =>
  state._tag === 'Opening' ? (state.getting?.part ?? null) : null;

export const isOpeningLong = ({ state }: Pick<Seen, 'state'>) =>
  state._tag === 'Opening' && state.isLong;

export const frameElement = (account: string) => `connect-ui-${account}`;
