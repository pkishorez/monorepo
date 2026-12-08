import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  Invite,
  PublicLetter,
  Sender,
} from '../../../../../../../../../server/rpc/contract/index.ts';
import type { ForYouShape } from './shape.ts';

type Self = InstanceOf<typeof ForYouShape>;

export interface Shared {
  readonly from: string;
  readonly name: string;
  readonly letter: PublicLetter;
}

const sendersOf = ({ data }: Self): ReadonlyArray<Sender> =>
  data.inbox.value?.senders ?? [];

export const invitesOf = (self: Self): ReadonlyArray<Invite> =>
  (self.data.inbox.value?.invites ?? []).filter(
    ({ from }) => !self.model.answered.includes(from),
  );

export const sharedOf = (self: Self): ReadonlyArray<Shared> =>
  sendersOf(self).flatMap(({ from, name, letters }) =>
    letters.map((letter) => ({ from, name, letter })),
  );

export const readingOf = (self: InstanceOf<typeof ForYouShape, 'Reading'>) =>
  sharedOf(self).find(
    ({ from, letter }) =>
      from === self.state.from && letter.id === self.state.id,
  ) ?? null;

export const hasAnything = (self: Self) =>
  invitesOf(self).length > 0 || sharedOf(self).length > 0;

export const isReading = ({ state }: Self) => state._tag === 'Reading';
