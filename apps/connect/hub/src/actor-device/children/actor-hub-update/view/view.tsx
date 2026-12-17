import { useEffect } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { toast, Toaster } from '@kestack/web-platform/ui/components/toast';
import type { HubUpdateShape } from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof HubUpdateShape>;

const noticeOf = (self: Self) => {
  if (self._tag === 'Ready') return 'ready';
  if (self._tag === 'Updating') return 'restarting';
  return self._tag === 'Failed' && self.state.step === 'restart'
    ? 'failed'
    : null;
};

export function Body(self: Self) {
  const { send } = self;
  const notice = noticeOf(self);
  useEffect(() => {
    if (notice === null) return;
    const shown =
      notice === 'ready'
        ? toast('A new version is ready', {
            duration: Infinity,
            action: {
              label: 'Restart',
              dismiss: false,
              onAction: () => send({ _tag: 'RestartChosen' }),
            },
          })
        : notice === 'restarting'
          ? toast('Restarting…', {
              type: 'loading',
              duration: Infinity,
              dismissible: false,
            })
          : toast('Couldn’t restart', {
              type: 'error',
              description: 'Connect tries the new version again in a minute.',
            });
    return () => void toast.dismiss(shown);
  }, [notice, send]);
  return (
    <Toaster className="mb-[calc(6rem+env(safe-area-inset-bottom,0px))]" />
  );
}
