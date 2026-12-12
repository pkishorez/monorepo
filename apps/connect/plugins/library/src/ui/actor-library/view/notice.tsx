import { useEffect, useRef } from 'react';
import { toast, Toaster } from '@kestack/web-platform/ui/components/toast';
import type { Self } from './props.ts';

const SHOWN_FOR = 6000;

export function Notices({ self }: { readonly self: Self }) {
  const { send } = self;
  const { notice } = self.model;
  const shown = useRef<ReturnType<typeof toast> | null>(null);
  const told = useRef(notice?.at ?? 0);
  useEffect(() => {
    const at = notice?.at ?? 0;
    if (at === told.current) return;
    told.current = at;
    if (shown.current !== null) toast.dismiss(shown.current);
    if (notice === null) return void (shown.current = null);
    const { move, change } = notice;
    const undo = notice.undo !== null && {
      label: 'Undo',
      onAction: () => send({ _tag: 'Undone' }),
    };
    shown.current = toast(notice.text, {
      duration: SHOWN_FOR,
      ...(move === null
        ? {
            description: notice.about,
            ...(undo && { action: undo }),
            ...(change !== null && {
              action: {
                label: 'Change',
                onAction: () => send({ _tag: 'ChoosingOpened', ...change }),
              },
            }),
          }
        : {
            action: {
              label: 'Move to folder',
              onAction: () => send({ _tag: 'MoveOpened', ...move }),
            },
            ...(undo && {
              cancel: { label: undo.label, onCancel: undo.onAction },
            }),
          }),
    });
  }, [notice, send]);
  useEffect(
    () => () => {
      if (shown.current !== null) toast.dismiss(shown.current);
    },
    [],
  );
  return <Toaster className="mb-24" />;
}
