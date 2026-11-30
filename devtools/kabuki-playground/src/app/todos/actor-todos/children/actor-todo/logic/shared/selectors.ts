import type { InstanceOf } from '@kestack/kabuki/types';
import type { TodoShape } from './shape.ts';

export const shownTitleOf = ({ model, state }: InstanceOf<typeof TodoShape>) =>
  state._tag === 'Saving' || state._tag === 'Failed'
    ? state.title
    : model.title;
