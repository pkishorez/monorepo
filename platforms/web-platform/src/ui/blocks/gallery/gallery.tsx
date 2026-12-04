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

/*
 * A gallery: things on the page, any of which opens them all over the
 * page, one at a time, to look at closely. It has two views. On the page
 * each `GalleryItem` is drawn however the app likes: a thumbnail, a
 * card, a chart. Pressed, the gallery opens over the page, and the item
 * flies out of its place into the middle of the screen; closed, it flies
 * back into its place, or into the place of whichever item it was moved
 * to. In between it zooms, pans, turns, swipes to the next item and is
 * lifted away, as the viewer says.
 *
 * The gallery's items are its `GalleryItem`s, in the order they are on
 * the page. Each draws itself in the gallery too: its `view` if it has
 * one, such as the large picture behind a thumbnail, or else the same
 * children again. That copy is something to look at, never to use: what
 * it holds takes no presses and no focus.
 *
 * It is UI SDK's Dialog, which keeps the page inert and unscrolled
 * behind it, keeps focus inside and gives it back to the item, and hears
 * Escape and Back. Each of those asks it to close, and it closes the way
 * every close does, by flying the item home. None of the dialog's own
 * looks fit, so it draws its own.
 */

type Shared = {
  /** The item the gallery shows, or shows last while closing; null while closed. */
  readonly shown: number | null;
  /** Every item's element, in page order. */
  readonly items: ReadonlyArray<HTMLElement>;
  /** Where each near item's view is drawn, by its place among the items. */
  readonly slots: ReadonlyMap<number, HTMLElement>;
  /** Where the shown item's caption is drawn. */
  readonly captionSlot: HTMLElement | null;
  /** Adds an item, and returns what takes it away. */
  readonly register: (item: HTMLElement) => () => void;
  /** Opens the gallery on an item. */
  readonly open: (index: number) => void;
};

const Shared = createContext<Shared | null>(null);

export type GalleryProps = {
  /** The page as the app draws it, with its `GalleryItem`s anywhere inside. */
  readonly children?: ReactNode;
  /**
   * The item shown, by its place among the items, or null while closed.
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

  // Open from the moment an item is asked for until the flight home lands.
  const [open, setOpen] = useState(false);
  const opening = index !== null && index >= 0 && index < items.length;
  if (opening && !open) setOpen(true);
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
        // Escape, Back and the rest ask; the gallery closes by flying home.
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
                  count={items.length}
                  index={opening ? index : null}
                  itemAt={(at) => items[at]}
                  onIndexChange={change}
                  onClosed={() => setOpen(false)}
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
