import { Dialog } from '@base-ui/react/dialog';
import type { FormEvent, ReactNode } from 'react';

export function FormDialog({
  open,
  onClose,
  title,
  onSubmit,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  onSubmit: (form: HTMLFormElement) => void;
  children: ReactNode;
  actions: ReactNode;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(event.currentTarget);
  };
  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-scrim transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup className="fixed top-[max(16px,env(safe-area-inset-top))] left-1/2 max-h-[calc(100dvh-32px)] w-[min(400px,calc(100vw-32px))] overflow-y-auto overscroll-contain -translate-x-1/2 rounded-2xl bg-surface p-6 shadow-(--shadow-overlay) outline-none transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 motion-reduce:transition-none sm:top-1/2 sm:-translate-y-1/2">
          <form onSubmit={submit} className="flex flex-col gap-5">
            <Dialog.Title className="text-lg font-semibold text-balance">
              {title}
            </Dialog.Title>
            {children}
            <div className="flex justify-end gap-2">{actions}</div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
