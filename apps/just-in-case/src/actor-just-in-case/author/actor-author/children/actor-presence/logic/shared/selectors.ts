import type { InstanceOf } from '@kestack/kabuki/types';
import {
  DEFAULT_WAIT,
  isOpen,
  opensAt,
} from '../../../../../../../server/rpc/contract/index.ts';
import type { PresenceShape } from './shape.ts';

type Self = InstanceOf<typeof PresenceShape>;

export const pulseOf = ({ data }: Self) => data.seen.value.pulse;

export const reachableOf = ({ data }: Self) => data.seen.value.reachable;

export const nowOf = ({ data }: Self) => data.now.value;

export const waitOf = (self: Self) => pulseOf(self)?.waitDays ?? DEFAULT_WAIT;

export const opensAtOf = (self: Self) => {
  const pulse = pulseOf(self);
  return pulse === null ? null : opensAt(pulse);
};

export const lastSeenOf = (self: Self) => pulseOf(self)?.lastSeen ?? null;

export const openNowOf = (self: Self) => {
  const pulse = pulseOf(self);
  return pulse !== null && isOpen(pulse, nowOf(self));
};
