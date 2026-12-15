import type { ReactNode } from 'react';

import './late.css';

export function Late({ children }: { readonly children: ReactNode }) {
  return (
    <div className="monoverse-late absolute inset-0 z-10 bg-background">
      {children}
    </div>
  );
}
