import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Logo } from './logo.tsx';
import { ThemeButton } from './theme-button.tsx';

export const SOURCE = 'https://github.com/pkishorez/monorepo';

export function Header({
  start,
  className = '',
}: {
  readonly start?: ReactNode;
  readonly className?: string;
}) {
  return (
    <header
      className={`flex h-16 items-center justify-between px-5 md:px-8 ${className}`}
    >
      <span className="-ml-2 flex items-center gap-2">
        {start}
        <Logo />
      </span>
      <span className="flex items-center gap-1">
        <Button
          variant="ghost"
          render={<a href={SOURCE} target="_blank" rel="noreferrer" />}
        >
          GitHub
        </Button>
        <ThemeButton />
      </span>
    </header>
  );
}
