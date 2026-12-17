import { saveScroll, savedScroll, scrolledElement } from '../router/index.ts';
import type { RouterModel } from '../router/index.ts';
import { entryOf } from './frame.ts';

const hashOf = (url: string) => {
  const at = url.indexOf('#');
  return at < 0 ? '' : decodeURIComponent(url.slice(at + 1));
};

const toHash = (hash: string) => {
  const element = hash ? document.getElementById(hash) : null;
  element?.scrollIntoView();
  return element !== null;
};

export interface ScrollKeeper {
  settle(model: RouterModel, navigating: boolean): void;
  listen(): () => void;
}

export const scrollKeeper = (shown: {
  readonly current: RouterModel;
}): ScrollKeeper => {
  let handled: string | null = null;
  return {
    settle: (model, navigating) => {
      const entry = entryOf(model);
      if (navigating || handled === entry.key) return;
      handled = entry.key;
      const { kind, resetScroll } = model.move;
      const hash = hashOf(entry.url);
      if (kind === 'push' || kind === 'replace') {
        if (resetScroll && !toHash(hash)) scrollTo(0, 0);
        return;
      }
      const saved = savedScroll(entry.key);
      if (!saved) {
        if (!toHash(hash) && kind !== 'load') scrollTo(0, 0);
        return;
      }
      for (const [name, [x, y]] of Object.entries(saved)) {
        if (name === 'window') scrollTo(x, y);
        else {
          const element = scrolledElement(name);
          if (element) {
            element.scrollLeft = x;
            element.scrollTop = y;
          }
        }
      }
    },
    listen: () => {
      const hidden = () => saveScroll(entryOf(shown.current).key);
      addEventListener('pagehide', hidden);
      return () => removeEventListener('pagehide', hidden);
    },
  };
};
