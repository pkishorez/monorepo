import { Layer } from 'effect';
import { Adapter, KEY } from '../contract/index.ts';
import { keyIn } from '../shared/index.ts';

const CHANGED = '@kestack/kabuki/routing:changed';

/**
 * The browser's own history, for an app that owns the URL: the whole
 * site, or everything under its base.
 */
export const browser = () =>
  Layer.sync(Adapter, () => {
    const tell = () => dispatchEvent(new Event(CHANGED));
    return {
      url: () => `${location.pathname}${location.search}`,
      hash: () => decodeURIComponent(location.hash.slice(1)),
      key: () => keyIn(history.state),
      listen: (changed) => {
        addEventListener('popstate', changed);
        addEventListener(CHANGED, changed);
        return () => {
          removeEventListener('popstate', changed);
          removeEventListener(CHANGED, changed);
        };
      },
      push: (url, key) => {
        history.pushState({ [KEY]: key }, '', url);
        tell();
      },
      replace: (url, key) => {
        history.replaceState({ [KEY]: key }, '', url);
        tell();
      },
      go: (by) => history.go(by),
      leave: (url, options) =>
        options?.replace ? location.replace(url) : location.assign(url),
    };
  });
