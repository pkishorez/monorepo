import type { ReactNode } from 'react';
import { Header } from './header.tsx';

export function Paper({
  busy = false,
  children,
}: {
  readonly busy?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      aria-busy={busy || undefined}
      className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col pt-[env(safe-area-inset-top)] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[calc(3rem+env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))]"
    >
      <Header />
      <main className="flex flex-1 flex-col pt-[12vh] sm:pt-[16vh]">
        {children}
      </main>
    </div>
  );
}
