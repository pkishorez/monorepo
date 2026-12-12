import type { ReactNode } from 'react';
import './ui/styles.css';

/*
 * The package's own fixtures, such as the Install Prompt, on the new UI's
 * stylesheet, over the page's background.
 */
export default function CosmosDecorator({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <div className="min-h-svh bg-background text-foreground">{children}</div>
  );
}
