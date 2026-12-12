import { createContext } from 'react';

export interface PageLayer {
  readonly covered: boolean;
  readonly inner: boolean;
  readonly onBack: { current: () => void };
}

export const PageLayerContext = createContext<PageLayer | null>(null);
