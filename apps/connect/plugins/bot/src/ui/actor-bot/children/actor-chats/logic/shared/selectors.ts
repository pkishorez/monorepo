import type { InstanceOf } from '@kestack/kabuki/types';
import type { ChatsShape } from './shape.ts';

type Data = InstanceOf<typeof ChatsShape>;

const resultOf = ({ data }: Data) => data.chats.value;

export const chatsOf = (data: Data) => {
  const result = resultOf(data);
  return result._tag === 'Pending'
    ? []
    : (result.value ?? []).toSorted((a, b) => b.lastActivity - a.lastActivity);
};

export const chatsProblem = (data: Data) => {
  const result = resultOf(data);
  return result._tag === 'Failure' ? result.error.message : null;
};

export const isListing = (data: Data) => resultOf(data)._tag === 'Pending';
