import { Drawer } from '@base-ui/react/drawer';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

const BACKDROP =
  'fixed inset-0 bg-scrim opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] data-[swiping]:duration-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-200 data-[starting-style]:opacity-0 motion-reduce:transition-none';

const SURFACE =
  'flex max-h-[85dvh] w-full flex-col rounded-t-2xl bg-surface shadow-(--shadow-overlay) outline-none [transform:translateY(var(--drawer-swipe-movement-y,0px))] transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] data-[swiping]:duration-0 data-[swiping]:select-none data-[ending-style]:duration-200 motion-reduce:transition-none';

const PHONE_ENDS =
  'data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)]';

const WIDE =
  'sm:max-w-[440px] sm:rounded-2xl sm:data-[ending-style]:opacity-0 sm:data-[starting-style]:opacity-0 sm:data-[ending-style]:[transform:scale(0.97)] sm:data-[starting-style]:[transform:scale(0.97)]';

export function Panel({
  open,
  onClose,
  busy,
  focusOnClose,
  mark,
  title,
  lead,
  children,
  action,
}: {
  open: boolean;
  onClose: () => void;
  busy: boolean;
  focusOnClose: () => HTMLElement | null | false;
  mark: ReactNode;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <Drawer.Portal>
        <Drawer.Backdrop className={BACKDROP} />
        <Drawer.Viewport className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4">
          <Drawer.Popup
            finalFocus={focusOnClose}
            className={`${SURFACE} ${PHONE_ENDS} ${WIDE}`}
          >
            <span
              aria-hidden="true"
              className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-line sm:hidden"
            />
            <div className="flex items-center gap-3.5 pt-3 pr-3 pb-4 pl-5 sm:pt-4 sm:pl-6">
              {mark}
              <div className="min-w-0 flex-1">
                <Drawer.Title className="text-[17px] leading-snug font-semibold break-words">
                  {title}
                </Drawer.Title>
                {lead ? (
                  <Drawer.Description className="text-sm text-muted-fg break-words">
                    {lead}
                  </Drawer.Description>
                ) : null}
              </div>
              <Drawer.Close
                aria-label="Close"
                disabled={busy}
                className="grid size-11 shrink-0 place-items-center self-start rounded-lg text-muted-fg transition-[background-color,color,scale] duration-150 ease-out hover:bg-hover hover:text-fg active:scale-[0.96] disabled:pointer-events-none disabled:text-faint motion-reduce:transition-none"
              >
                <X aria-hidden="true" className="size-[18px]" />
              </Drawer.Close>
            </div>
            <Drawer.Content className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6">
              {children}
            </Drawer.Content>
            <div className="flex flex-col gap-3 px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
              {action}
            </div>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
