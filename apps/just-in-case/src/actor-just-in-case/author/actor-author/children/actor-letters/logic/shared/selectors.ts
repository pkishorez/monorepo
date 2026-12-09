import type { InstanceOf } from '@kestack/kabuki/types';
import {
  isOpen,
  latestOpening,
  monthsFrom,
  yearsFrom,
} from '../../../../../../../server/rpc/contract/index.ts';
import type { LettersShape } from './shape.ts';

type Self = InstanceOf<typeof LettersShape>;

export interface Shown {
  readonly id: string;
  readonly to: string;
  readonly body: string;
  readonly link: string;
  readonly writtenAt: number;
  readonly opensAt: number;
  readonly public: boolean;
  readonly recipients: ReadonlyArray<string>;
}

export const lettersOf = ({ data }: Self): ReadonlyArray<Shown> => {
  const result = data.letters.value;
  if (result._tag === 'Pending') return [];
  return (result.value ?? []).map(
    ({
      id,
      to,
      body,
      link,
      writtenAt,
      opensAt,
      public: shared,
      recipients,
    }) => ({
      id,
      to,
      body,
      link,
      writtenAt,
      opensAt,
      public: shared,
      recipients,
    }),
  );
};

export const letterOf = (self: Self, id: string) =>
  lettersOf(self).find((letter) => letter.id === id) ?? null;

export const isLoading = ({ data }: Self) =>
  data.letters.value._tag === 'Pending';

export const syncProblemOf = ({ data }: Self) => {
  const result = data.letters.value;
  return result._tag === 'Failure' ? result.error.message : null;
};

export const isLinked = (letter: Shown) => letter.link !== '';

export const countOf = (self: Self) => lettersOf(self).length;

export const nowOf = ({ data }: Self) => data.now.value;

export const isOpenNow = (self: Self, letter: Shown) =>
  isOpen(letter.opensAt, nowOf(self));

export const openingsOf = (self: Self) => {
  const now = nowOf(self);
  return {
    earliest: now,
    latest: latestOpening(now),
    presets: [
      { label: 'In a month', at: monthsFrom(now, 1) },
      { label: 'In a year', at: yearsFrom(now, 1) },
      { label: 'In 5 years', at: yearsFrom(now, 5) },
      { label: 'In 10 years', at: yearsFrom(now, 10) },
    ],
  };
};

export type Openings = ReturnType<typeof openingsOf>;

export const isDraftOpen = (self: InstanceOf<typeof LettersShape, 'Writing'>) =>
  isOpen(self.state.opensAt, nowOf(self));
