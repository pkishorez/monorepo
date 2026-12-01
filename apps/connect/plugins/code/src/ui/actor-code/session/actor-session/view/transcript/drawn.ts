import { createContext, type ReactNode, useContext } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { Harness } from '@kestack/connect-plugin-code/api';
import type { Item, SessionShape } from '../../logic/shared/index.ts';

export type Drawn = {
  readonly send: ViewPropsOf<typeof SessionShape>['send'];
  readonly running: boolean;
  readonly folder: string | null;
  readonly harness: Harness | null;
  readonly forks: boolean;
  readonly forking: boolean;
  readonly reading: ReadonlyArray<string>;
  readonly item: (item: Item) => ReactNode;
};

export const DrawnContext = createContext<Drawn | null>(null);

export const useDrawn = () => {
  const drawn = useContext(DrawnContext);
  if (drawn === null)
    throw new Error('A transcript item is drawn in its Session.');
  return drawn;
};
