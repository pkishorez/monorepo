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
    shown.current =
      notice === null
        ? null
        : toast(notice.text, {
            description: notice.about,
            duration: SHOWN_FOR,
            ...(notice.undo === null
              ? {}
              : {
                  action: {
                    label: 'Undo',
                    onAction: () => send({ _tag: 'Undone' }),
                  },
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
