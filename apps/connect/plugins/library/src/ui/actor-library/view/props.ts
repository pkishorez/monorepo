import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { LibraryShape } from '../logic/shared/index.ts';

export type Self = ViewPropsOf<typeof LibraryShape>;

export type BodyProps = Self & {
  readonly opened: ReactNode;
  readonly playing: ReactNode;
};
