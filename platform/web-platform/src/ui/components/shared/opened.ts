import {
  Children,
  createContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import type { ReactNode, RefObject } from 'react';

export const Opened = createContext<{
  readonly back: () => void;
  readonly closes: boolean;
} | null>(null);

export const IsOpen = createContext(true);

export const IsCovered = createContext(false);

export const isFilled = (screen: ReactNode) =>
  Children.toArray(screen).length > 0;

const OVERLAYS =
  '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]';

export function useEscape(
  sheet: RefObject<HTMLElement | null>,
  back: () => void,
) {
  const latest = useRef(back);
  useLayoutEffect(() => {
    latest.current = back;
  });
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.isComposing || document.querySelector(OVERLAYS) !== null)
        return;
      if (sheet.current?.closest('[inert]')) return;
      if (sheet.current?.querySelector('[data-slot=stack-over]:not([inert])'))
        return;
      event.preventDefault();
      latest.current();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [sheet]);
}
