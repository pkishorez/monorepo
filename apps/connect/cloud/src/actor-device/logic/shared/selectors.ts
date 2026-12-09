import type { InstanceOf } from '@kestack/kabuki/types';
import type { DeviceShape } from './shape.ts';

type SignedIn = InstanceOf<typeof DeviceShape, 'SignedIn'>['state'];

export const switchingOf = ({ busy, others }: SignedIn) =>
  busy !== null && others.some(({ id }) => id === busy)
    ? { id: busy, shown: true }
    : null;

export const peopleOf = (state: SignedIn) => ({
  active: state.active,
  others: state.others,
  busy: state.busy,
  switching: switchingOf(state),
  failed: state.failed?.reason ?? null,
});
