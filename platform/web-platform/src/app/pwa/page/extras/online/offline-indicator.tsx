import { useOnline } from '@kestack/kabuki/react/pwa';
import { WifiOffIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Shown while offline.
 *
 * The live region is always rendered so screen readers announce the change. It
 * stacks above sheets and their backdrop (z-50).
 */
export const OfflineIndicator = (props: {
  readonly message?: string;
}): ReactNode => {
  const online = useOnline();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-60 flex justify-center"
    >
      {!online && (
        <span className="inline-flex items-center gap-2 rounded-full bg-foreground px-3 py-1.5 text-caption text-background shadow-md transition-[opacity,translate] duration-200 ease-out starting:-translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0">
          <WifiOffIcon aria-hidden="true" className="size-3.5" />
          {props.message ?? "You're offline"}
        </span>
      )}
    </div>
  );
};
