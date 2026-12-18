import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Dialog, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../foundations/index.ts';
import { ITEM_CLASS, DIALOG_CLASS, ZONE_CLASS } from './styles.ts';
import { Viewer } from './viewer/index.ts';

type Shared = {
  readonly shown: number | null;
  readonly items: ReadonlyArray<HTMLElement>;
  readonly slots: ReadonlyMap<number, HTMLElement>;
  readonly captionSlot: HTMLElement | null;
  readonly register: (item: HTMLElement) => () => void;
  readonly open: (index: number) => void;
};

const Shared = createContext<Shared | null>(null);

export type GalleryProps = {
  /** The page as the app draws it, with its `GalleryItem`s anywhere inside. */
  readonly children?: ReactNode;
  /**
   * The item shown, by its place among the items, or null while closed.
   *
   * Pass it with `onIndexChange` to open, move and close the gallery from
   * the app; without it, the gallery keeps its own.
   */
  readonly index?: number | null;
  /** Called as the gallery opens, moves to another item, or starts to close. */
  readonly onIndexChange?: (index: number | null) => void;
};

/** Holds the items, and opens over the page when one is pressed. */
export function Gallery({
  children,
  index: asked,
  onIndexChange,
}: GalleryProps) {
  const [own, setOwn] = useState<number | null>(null);
  const index = asked === undefined ? own : asked;
  const change = (next: number | null) => {
    if (asked === undefined) setOwn(next);
    onIndexChange?.(next);
  };

  const [items, setItems] = useState<ReadonlyArray<HTMLElement>>([]);
  const register = useCallback((item: HTMLElement) => {
    setItems((all) => inPageOrder([...all, item]));
    return () => setItems((all) => all.filter((each) => each !== item));
  }, []);

  const [open, setOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  const opening = index !== null && index >= 0 && index < items.length;
  if (opening && !open) setOpen(true);
  if (!opening && own !== null) setOwn(null);
  const last = useRef<number | null>(null);
  if (opening) last.current = index;
  const shown = open ? last.current : null;

  const [slots, setSlots] = useState<ReadonlyMap<number, HTMLElement>>(
    () => new Map(),
  );
  const onSlot = useCallback((at: number, slot: HTMLElement | null) => {
    setSlots((all) => {
      if (slot === null ? !all.has(at) : all.get(at) === slot) return all;
      const next = new Map(all);
      if (slot === null) next.delete(at);
      else next.set(at, slot);
      return next;
    });
  }, []);
  const [captionSlot, setCaptionSlot] = useState<HTMLElement | null>(null);

  return (
    <Shared
      value={{
        shown,
        items,
        slots,
        captionSlot,
        register,
        open: change,
      }}
    >
      {children}
      <Dialog
        open={open}
        dismissible={false}
        onDismissAttempt={() => change(null)}
      >
        <DialogContent
          data-slot="gallery"
          initialFocus="[data-slot=gallery-screen]"
          className={DIALOG_CLASS}
        >
          <DialogTitle className="sr-only">Gallery</DialogTitle>
          {shown === null ? null : (
            <GestureProvider>
              <GestureZone trapped className={ZONE_CLASS}>
                <Viewer
                  key={visit}
                  count={items.length}
                  index={opening ? index : null}
                  itemAt={(at) => items[at]}
                  onIndexChange={change}
                  onClosed={() => {
                    setOpen(false);
                    setVisit((before) => before + 1);
                  }}
                  onSlot={onSlot}
                  onCaptionSlot={setCaptionSlot}
                />
              </GestureZone>
            </GestureProvider>
          )}
        </DialogContent>
      </Dialog>
    </Shared>
  );
}

export type GalleryItemProps = Omit<
  ComponentProps<'div'>,
  'className' | 'children'
> & {
  /** What it is on the page, and in the gallery too unless `view` is given. */
  readonly children?: ReactNode;
  /** What the gallery shows for it instead, such as the large picture behind a thumbnail. */
  readonly view?: ReactNode;
  /** Said under it while the gallery shows it. */
  readonly caption?: ReactNode;
  /** Added last, so it wins over the item's own classes. */
  readonly className?: string;
};

/**
 * One thing in the gallery: drawn on the page as its children, and
 * pressed, or Enter or Space on it, opens the gallery on it.
 */
export function GalleryItem({
  children,
  view,
  caption,
  className,
  onClick,
  onKeyDown,
  ...props
}: GalleryItemProps) {
  const gallery = useContext(Shared);
  if (gallery === null) throw new Error('A GalleryItem goes in a Gallery.');
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const { register } = gallery;
  useLayoutEffect(
    () => (element === null ? undefined : register(element)),
    [element, register],
  );
  const at = element === null ? -1 : gallery.items.indexOf(element);
  const slot = gallery.slots.get(at);
  const shown = at >= 0 && gallery.shown === at;
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        {...props}
        ref={setElement}
        data-slot="gallery-item"
        data-shown={shown ? '' : undefined}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented && at >= 0) gallery.open(at);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || at < 0) return;
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          gallery.open(at);
        }}
        className={cn(ITEM_CLASS, className)}
      >
        {children}
      </div>
      {slot === undefined ? null : createPortal(view ?? children, slot)}
      {shown && caption !== undefined && gallery.captionSlot !== null
        ? createPortal(caption, gallery.captionSlot)
        : null}
    </>
  );
}

const inPageOrder = (items: ReadonlyArray<HTMLElement>) =>
  [...items].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
