import { createContext, useContext, useEffect } from 'react';
import { Effect } from 'effect';
import type { Insets } from '@kestack/connect-protocol/frame';
import type { HostService } from '../services/host/contract/index.js';

export const HostContext = createContext<HostService | null>(null);

export const useHost = (): HostService | null => useContext(HostContext);

export const useImmersive = (wanted: boolean): void => {
  const host = useHost();
  useEffect(() => {
    if (!wanted || host === null) return;
    Effect.runFork(host.setFills(true));
    return () => {
      Effect.runFork(host.setFills(false));
    };
  }, [wanted, host]);
};

const EDGES = ['top', 'right', 'bottom', 'left'] as const;

const MOST = 200;

const room = (value: number) => Math.min(MOST, Math.max(0, value));

export const applyInsets = (insets: Insets, screen: Insets = insets): void => {
  if (typeof document === 'undefined') return;
  const style = document.documentElement.style;
  for (const edge of EDGES) {
    style.setProperty(`--safe-${edge}`, `${room(insets[edge])}px`);
    style.setProperty(`--screen-${edge}`, `${room(screen[edge])}px`);
  }
};
