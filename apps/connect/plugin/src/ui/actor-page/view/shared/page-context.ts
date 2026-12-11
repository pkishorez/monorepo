import { createContext } from 'react';

export interface PageParts {
  readonly title: HTMLElement | null;
  readonly end: HTMLElement | null;
  readonly computer: string | null;
  readonly scrolled: (under: boolean) => void;
  readonly within: (inner: boolean) => void;
}

export const PageContext = createContext<PageParts>({
  title: null,
  end: null,
  computer: null,
  scrolled: () => {},
  within: () => {},
});
