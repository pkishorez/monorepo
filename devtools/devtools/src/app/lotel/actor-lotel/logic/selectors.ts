import type { InstanceOf } from '@kestack/kabuki/types';
import type { LotelShape } from './shared/index.js';

export const isOpen = ({ model }: InstanceOf<typeof LotelShape>) =>
  model.opened !== null;

export const openedOf = ({ model }: InstanceOf<typeof LotelShape>) =>
  model.opened ?? '';
