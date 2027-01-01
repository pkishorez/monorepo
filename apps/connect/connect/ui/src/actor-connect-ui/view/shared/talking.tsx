import { createContext, use } from 'react';
import type { ReactNode } from 'react';
import type { TalkNow } from '../../shared/index.ts';

interface Shared {
  readonly talk: TalkNow | null;
  readonly onDrop: () => void;
}

const TalkingContext = createContext<Shared>({ talk: null, onDrop: () => {} });

export function Talking({
  children,
  ...shared
}: Shared & { readonly children: ReactNode }) {
  return <TalkingContext value={shared}>{children}</TalkingContext>;
}

export const useTalking = () => use(TalkingContext);
