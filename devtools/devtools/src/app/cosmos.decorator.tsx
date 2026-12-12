import type { ReactNode } from 'react';
import './cosmos.css';

export default function CosmosDecorator({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background text-foreground min-h-svh">{children}</div>
  );
}
