import type { SelfOf } from '@kestack/kabuki/types';
import type { TabsShape } from './shape.ts';

export const forget = (self: SelfOf<typeof TabsShape>, app: string) =>
  self.send({ _tag: 'AppGone', app });
