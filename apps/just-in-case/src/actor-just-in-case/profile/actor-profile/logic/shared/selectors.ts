import type { InstanceOf } from '@kestack/kabuki/types';
import type { PublicLetter } from '../../../../../server/rpc/contract/index.ts';
import type { ProfileShape } from './shape.ts';

type Shown = InstanceOf<typeof ProfileShape, 'Shown'>;

type Of<Tag extends PublicLetter['_tag']> = Extract<
  PublicLetter,
  { readonly _tag: Tag }
>;

export const openedOf = ({ state }: Shown) =>
  state.profile.letters.filter(
    (letter): letter is Of<'Opened'> => letter._tag === 'Opened',
  );

export const sealedOf = ({ state }: Shown) =>
  state.profile.letters.filter(
    (letter): letter is Of<'Sealed'> => letter._tag === 'Sealed',
  );

export const nextOpeningOf = (self: Shown) => {
  const days = sealedOf(self).map(({ opensAt }) => opensAt);
  return days.length === 0 ? null : Math.min(...days);
};
