import type { ReactNode } from 'react';
import { Logo, type LogoState } from '../../../view/shared/index.ts';

export function Screen({
  logo,
  end,
  children,
}: {
  readonly logo: LogoState;
  readonly end: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-y-auto overscroll-contain bg-background">
      <header className="box-content flex h-13 shrink-0 items-center justify-between pt-[env(safe-area-inset-top)] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
        <Logo state={logo} size="bar" />
        {end}
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-8 pt-6 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(3rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] md:pb-[18dvh]">
        {children}
      </main>
    </div>
  );
}
