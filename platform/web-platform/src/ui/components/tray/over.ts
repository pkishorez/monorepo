import { createContext } from 'react';

export type Under = {
  readonly slot: HTMLElement | null;
  readonly hidden: () => number;
  readonly cover: (on: boolean) => void;
  readonly grow: () => void;
};

export const UnderContext = createContext<Under | null>(null);
