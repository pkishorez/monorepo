import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Network } from 'lucide-react';
import { CLEAR_OF_LAUNCHER, useIsMobile } from '../../shared/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import { DEVTOOLS_BUTTON } from '../shared/index.ts';

export function DevtoolsDialog({
  devtools,
  label = 'Devtools',
  status,
  storageKey = 'devtools-dialog',
  shortcut = true,
  onPhones = true,
}: {
  readonly devtools: ReactNode;
  readonly label?: string;
  readonly status?: ReactNode;
  readonly storageKey?: string;
  readonly shortcut?: boolean;
  readonly onPhones?: boolean;
}) {
  const [kept, setKept] = useState(false);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) setKept(JSON.parse(stored).open === true);
    } catch {}
  }, [storageKey]);
  const keep = (open: boolean | ((was: boolean) => boolean)) =>
    setKept((was) => {
      const next = typeof open === 'function' ? open(was) : open;
      try {
        localStorage.setItem(storageKey, JSON.stringify({ open: next }));
      } catch {}
      return next;
    });
  const phone = useIsMobile();
  const away = phone && !onPhones;
  const open = kept && !away;
  const [mounted, setMounted] = useState(false);
  if (open && !mounted) setMounted(true);

  const toggle = useRef(() => {});
  toggle.current = () => {
    if (!away) keep((was) => !was);
  };
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (event: KeyboardEvent) => {
      if (!((event.ctrlKey || event.metaKey) && event.key === '/')) return;
      event.preventDefault();
      toggle.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setTimeout(() => {
        if (!event.defaultPrevented) keep(false);
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const button = useRef<HTMLDivElement>(null);
  const [reserve, setReserve] = useState(0);
  useEffect(() => {
    const at = button.current;
    if (!at) return;
    const measure = () =>
      setReserve(window.innerWidth - at.getBoundingClientRect().left);
    const observer = new ResizeObserver(measure);
    observer.observe(at);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [away]);

  return (
    <>
      {mounted && (
        <div
          role="dialog"
          hidden={!open}
          aria-label={label}
          className="fixed inset-0 z-40"
          style={{ '--dock-reserve': `${reserve}px` } as CSSProperties}
        >
          {devtools}
        </div>
      )}

      {!away && (
        <div
          ref={button}
          {...{ [DEVTOOLS_BUTTON]: '' }}
          className={cn(
            'bg-background fixed right-3 bottom-[9px] z-50 flex h-9 items-center rounded-md border transition-shadow duration-150',
            CLEAR_OF_LAUNCHER,
            !open &&
              'shadow-[0_1px_2px_rgb(0_0_0/0.04),0_4px_16px_-4px_rgb(0_0_0/0.12)]',
          )}
        >
          <button
            type="button"
            aria-pressed={open}
            aria-label={`${open ? 'Close' : 'Open'} ${label}`}
            title={`${open ? 'Close' : 'Open'} ${label} (Ctrl /${open ? ' or Esc' : ''})`}
            onClick={() => keep(!open)}
            className="text-muted-foreground hover:text-foreground aria-pressed:text-foreground aria-pressed:bg-muted relative grid h-full w-9 place-items-center rounded-[5px] transition-colors duration-150 outline-offset-2 focus-visible:outline-2 [&_svg]:size-4"
          >
            <Network />
            {status && (
              <span className="pointer-events-none absolute top-1.5 right-1.5">
                {status}
              </span>
            )}
          </button>
        </div>
      )}
    </>
  );
}
