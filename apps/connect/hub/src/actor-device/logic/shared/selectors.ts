import {
  pageOfHost,
  placeOfConnect,
  samePlace,
} from '@kestack/connect-protocol/forward';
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

const urlOf = (text: string) => (URL.canParse(text) ? new URL(text) : null);

export const backTo = (back: string, hub: string): string | null => {
  const to = urlOf(back);
  const from = urlOf(hub);
  if (to === null || from === null) return null;
  if (to.protocol !== from.protocol || to.port !== from.port) return null;
  if (to.username !== '' || to.password !== '') return null;
  const page = pageOfHost(to.hostname);
  const place = placeOfConnect(from.hostname);
  return page !== null && place !== null && samePlace(place, page)
    ? to.href
    : null;
};
