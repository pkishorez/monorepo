import { createContext, useContext } from 'react';
import type { Account, PageData } from '../../pages/api/index.ts';

export interface Root {
  readonly busy: string | null;
  readonly known: string | null;
  readonly switching: {
    readonly userId: string;
    readonly shown: boolean;
  } | null;
  readonly last: { current: PageData | null };
  readonly switchTo: (account: Account) => void;
  readonly signOut: (account: Account) => void;
  readonly signOutAll: () => void;
}

export const RootContext = createContext<Root | null>(null);

export const useRoot = (): Root => {
  const root = useContext(RootContext);
  if (!root) throw new Error('A page is drawn outside the root page');
  return root;
};
