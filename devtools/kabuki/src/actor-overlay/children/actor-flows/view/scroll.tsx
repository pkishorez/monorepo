import type { ReactNode } from 'react';

export function Scroll({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pb-4 [scrollbar-gutter:stable]">
      {children}
    </div>
  );
}
