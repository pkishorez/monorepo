import type { ReactNode } from 'react';
import { Start } from '@kestack/kabuki/react/start';
import { KabukiDevtools } from '@kestack/devtools-kabuki/app';

export function Devtools({ children }: { readonly children: ReactNode }) {
  return (
    <KabukiDevtools runtime={Start.useRuntime()} storageKey="hybrid:devtools">
      {children}
    </KabukiDevtools>
  );
}
