import type { InstanceOf } from '@kestack/kabuki/types';
import type { LettersShape } from './shape.ts';

type Self = InstanceOf<typeof LettersShape>;

export interface Shown {
  readonly id: string;
  readonly to: string;
  readonly body: string;
  readonly link: string;
  readonly writtenAt: number;
}

export const lettersOf = ({ data }: Self): ReadonlyArray<Shown> => {
  const result = data.letters.value;
  if (result._tag === 'Pending') return [];
  return (result.value ?? []).map(({ id, to, body, link, writtenAt }) => ({
    id,
    to,
    body,
    link,
    writtenAt,
  }));
};

export const letterOf = (self: Self, id: string) =>
  lettersOf(self).find((letter) => letter.id === id) ?? null;

export const isLoading = ({ data }: Self) =>
  data.letters.value._tag === 'Pending';

export const syncProblemOf = ({ data }: Self) => {
  const result = data.letters.value;
  return result._tag === 'Failure' ? result.error.message : null;
};

export const countOf = (self: Self) => lettersOf(self).length;
