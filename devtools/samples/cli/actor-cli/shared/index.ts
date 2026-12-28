import type { InstanceOf } from '@kestack/kabuki/types';
import type { CliShape } from '../shape.ts';

export const lineOf = ({
  state,
}: Pick<InstanceOf<typeof CliShape>, 'state'>): string | null => {
  switch (state._tag) {
    case 'SigningIn':
      return null;
    case 'Live':
      return state.todos === null
        ? `Signed in as ${state.email}.`
        : `Todos (${state.todos.length}): ${state.todos.map(({ title }) => title).join(', ')}`;
    case 'SignedOut':
      return `Signed out: ${state.why}.`;
  }
};
