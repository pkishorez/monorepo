import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { FakeAppShape } from '../shape.js';

export type Self = ViewPropsOf<typeof FakeAppShape> & {
  readonly at: string | null;
  readonly panel: ReactNode;
};
