import type { InstanceOf } from '@kestack/kabuki/types';
import type { Place, SettingsShape } from './shape.ts';

type Self = Pick<InstanceOf<typeof SettingsShape>, 'model' | 'props'>;

export interface PlaceRow {
  readonly place: Place;
  readonly title: string;
  readonly caption: string | null;
}

const counted = (count: number, one: string, many: string) =>
  count === 0 ? `No ${many}` : `${count} ${count === 1 ? one : many}`;

export const placesOf = ({ props }: Self): ReadonlyArray<PlaceRow> => [
  { place: 'account', title: 'Account', caption: props.active.email },
  {
    place: 'computers',
    title: 'Computers',
    caption: counted(props.computers.length, 'Computer', 'Computers'),
  },
  {
    place: 'apps',
    title: 'Apps',
    caption: counted(props.plugins.length, 'app', 'apps'),
  },
  { place: 'device', title: 'This device', caption: null },
];

export const placeTitleOf = (place: Place): string => {
  switch (place) {
    case 'account':
      return 'Account';
    case 'computers':
      return 'Computers';
    case 'apps':
      return 'Apps';
    case 'device':
      return 'This device';
  }
};

export const shownPlaceOf = ({ model }: Pick<Self, 'model'>): Place =>
  model.place ?? 'account';
