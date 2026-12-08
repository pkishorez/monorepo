import { ThemeToggle } from './theme-toggle.tsx';
import { Wordmark } from './wordmark.tsx';

export function Header() {
  return (
    <header className="flex h-13 items-center justify-between gap-4">
      <Wordmark />
      <ThemeToggle />
    </header>
  );
}
