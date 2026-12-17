import { hydrate } from '@lit-labs/ssr-client';
import { nothing, render } from 'lit-html';
import { bootWith } from '../../../shared/start/app/index.ts';
import type { DrawnRoot } from '../../../shared/start/app/index.ts';
import { appOf, attempt } from '../view/index.ts';
import { drawAround } from './app.ts';
import type { StartParts } from './app.ts';

const drawnIn = (root: HTMLElement): DrawnRoot<unknown> => ({
  redraw: (app) => void render(app, root),
  unmount: () => void render(nothing, root),
});

const drawIn = (root: HTMLElement, app: unknown) => {
  root.replaceChildren();
  render(app, root);
  return drawnIn(root);
};

export const takeOver = (
  root: HTMLElement,
  app: unknown,
): DrawnRoot<unknown> => {
  try {
    if (root.firstChild?.nodeType !== Node.COMMENT_NODE)
      throw new Error('its comments, which lit finds its parts by, are gone');
    attempt(() => hydrate(app, root));
  } catch (error) {
    console.error(
      '[@kestack/kabuki/start] the page drawn at the build is not what the app draws in the browser, so it is drawn afresh:',
      error,
    );
    return drawIn(root, app);
  }
  return drawnIn(root);
};

/**
 * Boots the app in `#root`: takes over the page the build drew when it is the
 * one the browser is at, and draws it fresh over the Shell's `loading`
 * otherwise, as when a host answers an unknown URL with another page.
 */
export const boot = bootWith<StartParts, unknown>({
  app: (parts, setup, running) =>
    drawAround(parts, appOf(parts.routed, setup)(), running),
  hydrate: takeOver,
  draw: drawIn,
});
