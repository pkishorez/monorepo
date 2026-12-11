import { createContext, useContext } from 'react';
import type { Item } from './todos.ts';

export type List = {
  readonly items: ReadonlyMap<string, Item>;
  readonly toggle: (id: string) => void;
  readonly remove: (id: string) => void;
};

export const ListContext = createContext<List>({
  items: new Map(),
  toggle: () => {},
  remove: () => {},
});
export const useList = () => useContext(ListContext);
