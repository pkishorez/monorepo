import type { InstanceOf } from '@kestack/kabuki/types';
import type { SidebarShape, Tab } from './shape.js';

export const tabOf = (
  { model }: InstanceOf<typeof SidebarShape>,
  fakes: boolean,
): Tab => (fakes ? (model.tab ?? 'world') : 'chat');
