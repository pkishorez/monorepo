import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type RefObject,
} from 'react';

export const escapes =
  (onBack: () => void) => (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (!event.currentTarget.contains(event.target as Node)) return;
    event.preventDefault();
    event.stopPropagation();
    onBack();
  };

export function useFocusOf(
  page: RefObject<HTMLElement | null>,
  leaving: boolean,
) {
  const before = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const giveBack = () => {
      const held = document.activeElement;
      if (held !== document.body && !page.current?.contains(held)) return;
      if (before.current instanceof HTMLElement)
        before.current.focus({ preventScroll: true });
    };
    if (leaving) return giveBack();
    before.current = document.activeElement;
    if (!page.current?.contains(document.activeElement))
      page.current?.focus({ preventScroll: true });
    return giveBack;
  }, [page, leaving]);
}
