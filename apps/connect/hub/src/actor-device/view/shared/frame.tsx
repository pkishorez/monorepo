import type { ReactNode } from 'react';
import { Logo, type LogoState } from './logo.tsx';

export function Frame({
  logo = 'still',
  children,
}: {
  readonly logo?: LogoState;
  readonly children?: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh justify-center px-6 pt-[max(30dvh,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex w-full max-w-sm flex-col gap-10">
        <Logo state={logo} />
        {children}
      </div>
    </main>
  );
}
