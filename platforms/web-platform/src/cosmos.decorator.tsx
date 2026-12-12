import type { ReactNode } from 'react';
import './ui/styles.css';

export default function CosmosDecorator({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <div className="min-h-svh bg-background text-foreground">{children}</div>
  );
}
