import { createContext } from 'react';
import type { Effect } from 'effect';
import type { Usage } from '../../store/tree/usage.js';
import type { Session } from '../../transport.js';

export interface Here {
  readonly title: string;
  readonly account: string;
  readonly session: Session | null;
  readonly usage: Effect.Effect<Usage>;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onClear: () => void;
}

export const HereContext = createContext<Here | null>(null);
