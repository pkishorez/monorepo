// oxlint-disable-next-line no-restricted-imports -- the head and the scroll are the page around the app: only an effect may write them.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLive } from '../../../react/index.ts';
import { MANAGED, tagsOf } from '../route/index.ts';
import type { Routes } from '../route/index.ts';
import { saveScroll, savedScroll, scrolledElement } from '../router/index.ts';
import type { RouterModel } from '../router/index.ts';

const current = (model: RouterModel) => model.entries[model.at]!;

const readyIn = (model: RouterModel) => (url: string) => {
  const loaded = model.data[url];
  return loaded?._tag === 'Ready' ? loaded.value : undefined;
};

export const metadataAt = (routes: Routes<any>, model: RouterModel) =>
  routes.metadata(current(model).route as never, readyIn(model));

export const useHead = (routes: Routes<any>, model: RouterModel): void => {
  const live = useLive();
  const metadata = metadataAt(routes, model);
  const tags = tagsOf(metadata);
  const written = JSON.stringify([metadata.title, tags]);
  useEffect(() => {
    if (!live) return;
    if (metadata.title !== undefined) document.title = metadata.title;
    for (const old of document.head.querySelectorAll(`[${MANAGED}]`))
      old.remove();
    for (const { tag, attributes } of tags) {
      const element = document.createElement(tag);
      for (const [name, value] of Object.entries(attributes))
        element.setAttribute(name, value);
      document.head.appendChild(element);
    }
  }, [written, live]);
};

const hashOf = (url: string) => {
  const at = url.indexOf('#');
  return at < 0 ? '' : decodeURIComponent(url.slice(at + 1));
};

const toHash = (hash: string) => {
  const element = hash ? document.getElementById(hash) : null;
  element?.scrollIntoView();
  return element !== null;
};

export const useScroll = (model: RouterModel, navigating: boolean): void => {
  const live = useLive();
  const entry = current(model);
  const handled = useRef<string | null>(null);
  const latest = useRef(entry.key);
  latest.current = entry.key;

  useEffect(() => {
    if (!live) return;
    const hidden = () => saveScroll(latest.current);
    addEventListener('pagehide', hidden);
    return () => removeEventListener('pagehide', hidden);
  }, [live]);

  useLayoutEffect(() => {
    if (!live || navigating || handled.current === entry.key) return;
    handled.current = entry.key;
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
  }, [entry.key, navigating, live]);
};
