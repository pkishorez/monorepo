import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  Invite,
  Place,
  Sharing,
  Spot,
} from '../../../../../../../server/rpc/contract/index.ts';
import type { PeopleShape } from './shape.ts';

type Self = InstanceOf<typeof PeopleShape>;

export interface Located {
  readonly from: string;
  readonly name: string;
  readonly initials: string;
  readonly spot: Spot;
  readonly me: boolean;
}

const MINUTE = 60_000;

const HOUR = 60 * MINUTE;

const DAY = 24 * HOUR;

export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.slice(0, 1).toUpperCase())
    .join('') || '?';

export const isLoaded = ({ data }: Self) => data.places.status !== 'initial';

export const invitesOf = (self: Self): ReadonlyArray<Invite> =>
  (self.data.places.value?.invites ?? []).filter(
    ({ from }) => !self.model.answered.includes(from),
  );

export const sharingOf = ({ data, model }: Self): ReadonlyArray<Sharing> =>
  model.changes.reduce<ReadonlyArray<Sharing>>(
    (shared, { email, location }) => {
      const others = shared.filter((each) => each.email !== email);
      if (!location) return others;
      const known = shared.find((each) => each.email === email);
      return [...others, known ?? { email, status: 'pending' }];
    },
    data.places.value?.sharing ?? [],
  );

export const sharesWithAnyone = (self: Self) => sharingOf(self).length > 0;

export const peopleOf = (self: Self): ReadonlyArray<Place> =>
  self.data.places.value?.people ?? [];

export const locatedOf = (self: Self): ReadonlyArray<Located> => {
  const others = peopleOf(self).flatMap(({ from, name, spot }) =>
    spot === null
      ? []
      : [{ from, name, initials: initialsOf(name), spot, me: false }],
  );
  const { me, reader } = self.model;
  const publishing = self.state._tag === 'On' && sharesWithAnyone(self);
  return me === null || !publishing
    ? others
    : [
        ...others,
        {
          from: reader.account,
          name: 'You',
          initials: initialsOf(reader.name || reader.email),
          spot: me,
          me: true,
        },
      ];
};

export const seenOf = (at: number, now: number) => {
  const ago = Math.max(0, now - at);
  if (ago < MINUTE) return 'Updated just now';
  if (ago < HOUR) return `Last seen ${Math.floor(ago / MINUTE)} min ago`;
  if (ago < DAY) return `Last seen ${Math.floor(ago / HOUR)} h ago`;
  const days = Math.floor(ago / DAY);
  return `Last seen ${days} ${days === 1 ? 'day' : 'days'} ago`;
};

export const nowOf = ({ data }: Self) => Math.max(data.now.value, 0);

export type LocationStatus = 'sharing' | 'paused' | null;

export const locationStatusOf = (self: Self): LocationStatus => {
  if (!sharesWithAnyone(self)) return null;
  if (self.state._tag === 'On') return 'sharing';
  return self.state._tag === 'Paused' ? 'paused' : null;
};
