export type Keep = {
  readonly leave: (index: number) => void;
  readonly land: (index: number) => void;
};

type Parts = {
  readonly row: () => HTMLElement | null;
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
        for (const panel of panels()) places.delete(panel);
        return;
      }
      const found = scrollerOf(box);
      if (found === null) return;
      const before = found.scrollTop;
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
