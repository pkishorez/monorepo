import { createContext } from 'react';
import type { Lamp } from '../../../core/index.ts';

export type Lamps = { readonly add: (lamp: Lamp) => () => void };

export const LampsContext = createContext<Lamps | null>(null);
