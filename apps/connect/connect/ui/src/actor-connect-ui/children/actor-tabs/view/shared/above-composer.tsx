import type { ReactNode } from 'react';

export function AboveComposer({ children }: { readonly children: ReactNode }) {
  return (
    <div className="@container/above">
      <div className="mx-auto w-full max-w-3xl px-4 pt-2 pb-3 @3xl/above:px-8">
        {children}
      </div>
    </div>
  );
}
