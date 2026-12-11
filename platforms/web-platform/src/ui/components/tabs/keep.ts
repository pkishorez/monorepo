/*
 * Where each panel is scrolled to, for panels that scroll with what is
 * around them rather than on their own. The row of tabs stays at the top,
 * so a tab can be changed from far down a long panel, and the next one
 * must not open at that depth, past its own end.
 *
 * As the panels start to move, what is around them scrolls back until
 * their top is under the row as it first was, and the panel being left is drawn
 * higher by as much, so nothing is seen to move: its place is kept in its
 * `translate`, and the one coming in has its own, or starts at its top.
 * Once they land, the panel in view gives its place back to the scroll.
 */

export type Keep = {
  /** The panels left panel `index`: each is drawn at its own place. */
  readonly leave: (index: number) => void;
  /** They came to rest on panel `index`. */
  readonly land: (index: number) => void;
};

type Parts = {
  /** The row of tabs, drawn over what scrolls under it. */
  readonly row: () => HTMLElement | null;
  /** What holds the panels. */
  readonly viewport: () => HTMLElement | null;
  readonly panels: () => readonly HTMLElement[];
};

const scrollerOf = (element: HTMLElement): Element | null => {
  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      at.scrollHeight > at.clientHeight
    )
      return at;
  }
  return document.scrollingElement;
};

// How far what is around the row has scrolled past where the row is first
// held: how much higher the row would be if nothing held it.
const pastTop = (row: HTMLElement | null): number => {
  if (row === null) return 0;
  const held = row.getBoundingClientRect().top;
  row.style.position = 'static';
  const free = row.getBoundingClientRect().top;
  row.style.removeProperty('position');
  return held - free;
};

export function createKeep({ row, viewport, panels }: Parts): Keep {
  const places = new WeakMap<HTMLElement, number>();
  let scroller: Element | null = null;

  return {
    leave(index) {
      const left = panels()[index];
      const box = viewport();
      const past = pastTop(row());
      if (scroller !== null || box === null || !left) return;
      if (past < 0.5) {
        // Scrolled back to where they all start: every panel at its top.
        for (const panel of panels()) places.delete(panel);
        return;
      }
      const found = scrollerOf(box);
      if (found === null) return;
      const before = found.scrollTop;
      // A pixel short of all the way, so the row is still held.
      found.scrollTop = before - (past - 1);
      places.set(left, before - found.scrollTop);
      scroller = found;
      for (const panel of panels()) {
        const place = places.get(panel) ?? 0;
        if (place > 0) panel.style.translate = `0 ${-place}px`;
      }
    },

    land(index) {
      if (scroller === null) return;
      const found = scroller;
      scroller = null;
      for (const panel of panels()) panel.style.removeProperty('translate');
      const landed = panels()[index];
      found.scrollTop += (landed && places.get(landed)) ?? 0;
    },
  };
}
