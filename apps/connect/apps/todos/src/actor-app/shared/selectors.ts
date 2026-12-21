import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppShape } from '../shape.ts';

type Read = InstanceOf<typeof AppShape>['data']['todos']['value'];

interface Seen {
  readonly data: { readonly todos: { readonly value: Read } };
}

const NONE = [] as const;

export const todosRead = ({ data }: Seen): Read => data.todos.value;

export const todosIn = (seen: Seen) => {
  const read = todosRead(seen);
  return read._tag === 'Pending' ? NONE : (read.value ?? NONE);
};

export const isBlank = (title: string) => title.trim() === '';
