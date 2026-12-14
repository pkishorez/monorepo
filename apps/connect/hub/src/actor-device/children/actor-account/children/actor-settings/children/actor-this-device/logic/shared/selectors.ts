import type { InstanceOf } from '@kestack/kabuki/types';
import { type Person } from '../../../../../../logic/shared/index.ts';
import type { Kept, ThisDeviceShape } from './shape.ts';

type Self = InstanceOf<typeof ThisDeviceShape>;

const UNITS = ['bytes', 'KB', 'MB', 'GB', 'TB'] as const;

export const bytesText = (bytes: number): string => {
  if (bytes < 1024) return bytes === 0 ? 'Nothing' : `${bytes} bytes`;
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < UNITS.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = size < 10 ? 1 : 0;
  return `${size.toLocaleString('en', { maximumFractionDigits: digits })} ${UNITS[unit]}`;
};

export interface StoredRow {
  readonly key: string;
  readonly title: string;
  readonly caption: string;
  readonly bytes: number;
}

const nameOf = (people: ReadonlyArray<Person>, account: string | null) =>
  people.find(({ id }) => id === account) ?? null;

export const storedRowsOf = (
  kept: Kept,
  people: ReadonlyArray<Person>,
): ReadonlyArray<StoredRow> => {
  const rows: Array<StoredRow> = [];
  const listings = kept.databases.filter(({ name }) => name === 'listing');
  for (const listing of listings) {
    const person = nameOf(people, listing.account);
    rows.push({
      key: `listing:${listing.account ?? ''}`,
      title:
        person === null
          ? 'An account no longer signed in'
          : `${person.name}’s Computers and apps`,
      caption:
        person?.email ?? 'Goes once Connect next checks who is signed in',
      bytes: listing.bytes,
    });
  }
  const own = kept.databases
    .filter(({ name }) => name !== 'listing')
    .reduce((sum, { bytes }) => sum + bytes, 0);
  rows.push({
    key: 'connect',
    title: 'Who is signed in',
    caption: 'Kept when you clear, so you stay signed in',
    bytes: own,
  });
  return rows;
};

export const listingBytesOf = (kept: Kept): number =>
  kept.databases
    .filter(({ name }) => name === 'listing')
    .reduce((sum, { bytes }) => sum + bytes, 0);

export const peopleOf = ({ props }: Self) => [props.active, ...props.others];
