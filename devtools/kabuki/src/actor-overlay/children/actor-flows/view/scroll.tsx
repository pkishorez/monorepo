import type { ReactNode } from 'react';

export function Scroll({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1rem,var(--safe-bottom,0px))] [scrollbar-gutter:stable] [&>*]:shrink-0">
      {children}
    </div>
  );
}
