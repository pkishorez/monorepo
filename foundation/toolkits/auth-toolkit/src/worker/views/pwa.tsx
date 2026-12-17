import { useEffect, type ReactNode } from 'react';
import { pwaIncluded } from '@kestack/kabuki/pwa';
import { PwaProvider, usePwa } from '@kestack/kabuki/react/pwa';
import { Spinner } from './shared/ui/index.ts';

function UpdatePrompt() {
  const { status, applyUpdate } = usePwa();
  const ready = status._tag === 'UpdateReady';
  useEffect(() => {
    if (!ready) return;
    const left = () => {
      if (document.visibilityState === 'hidden') void applyUpdate();
    };
    document.addEventListener('visibilitychange', left);
    return () => document.removeEventListener('visibilitychange', left);
  }, [ready, applyUpdate]);
  if (!ready && status._tag !== 'Updating') return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <div
        role="status"
        className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl bg-fg py-1.5 pr-1.5 pl-4 text-sm font-medium text-page shadow-[0_8px_24px_-8px_rgb(0_0_0/0.35)] motion-safe:animate-toast-in"
      >
        <p className="text-pretty">
          {ready ? 'A newer version of this page is ready.' : 'Updating…'}
        </p>
        {ready ? (
          <button
            type="button"
            onClick={() => void applyUpdate()}
            className="min-h-11 shrink-0 rounded-lg px-3 font-semibold transition-[background-color,scale] duration-150 ease-out hover:bg-page/10 active:scale-[0.96] motion-reduce:transition-none"
          >
            Reload
          </button>
        ) : (
          <span className="grid min-h-11 place-items-center px-3">
            <Spinner />
          </span>
        )}
      </div>
    </div>
  );
}

export function Pwa({ children }: { children: ReactNode }) {
  if (!pwaIncluded()) return children;
  return (
    <PwaProvider>
      {children}
      <UpdatePrompt />
    </PwaProvider>
  );
}
