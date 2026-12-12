import { createContext } from 'react';

export const UnderContext = createContext<boolean | null>(null);

export const DockSlotContext = createContext<
  ((slot: HTMLDivElement | null) => void) | null
>(null);
