import type { InitOf } from '@kestack/kabuki/types';
import type { SessionShape } from './shared/index.ts';

export const init: InitOf<typeof SessionShape> = ({ session, harness }) => ({
  model: { session, harness },
});
