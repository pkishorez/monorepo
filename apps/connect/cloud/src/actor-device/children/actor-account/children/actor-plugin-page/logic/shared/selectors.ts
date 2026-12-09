import type { InstanceOf } from '@kestack/kabuki/types';
import type { PluginPageShape } from './shape.ts';

export const urlOf = ({
  state,
}: Pick<InstanceOf<typeof PluginPageShape>, 'state'>) =>
  state._tag === 'Loading' || state._tag === 'Shown' ? state.url : null;
