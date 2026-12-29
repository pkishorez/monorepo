import { createContext } from 'react';

export const ScreenSwipes = createContext<{
  readonly bringsBack: boolean;
} | null>(null);
