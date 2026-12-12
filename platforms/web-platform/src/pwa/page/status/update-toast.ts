import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { createToaster } from '../../../ui/components/toast/index.ts';
import type { PwaStatus } from './client/index.js';

type Toaster = ReturnType<typeof createToaster<ReactNode>>;

/**
 * Mirrors the status into one toast that stays: shown while UpdateReady,
 * busy while Updating, gone otherwise. Closing it hides it until the next update.
 */
export const useUpdateToast = (
  toaster: Toaster,
  status: PwaStatus,
  labels: { readonly message: string; readonly acceptLabel: string },
  apply: () => Promise<void>,
): void => {
  const id = useRef<string | null>(null);
  const closed = useRef(false);
  const latestApply = useRef(apply);
  latestApply.current = apply;

  useEffect(() => {
    const tag = status._tag;
    if (tag !== 'UpdateReady' && tag !== 'Updating') {
      const open = id.current;
      id.current = null;
      closed.current = false;
      if (open !== null) toaster.dismiss(open);
      return;
    }
    if (closed.current) return;
    const applying = tag === 'Updating';
    const options = {
      title: labels.message,
      type: applying ? ('loading' as const) : ('default' as const),
      duration: Infinity,
      ...(applying
        ? {}
        : {
            action: {
              label: labels.acceptLabel,
              dismiss: false,
              onAction: () => {
                void latestApply.current();
              },
            },
          }),
      // Also runs for our own `dismiss` above, after `id` is already cleared.
      onDismiss: () => {
        if (id.current === null) return;
        id.current = null;
        closed.current = true;
      },
    };
    if (id.current === null) id.current = toaster(options);
    else toaster.update(id.current, options);
  }, [toaster, status._tag, labels.message, labels.acceptLabel]);
};
