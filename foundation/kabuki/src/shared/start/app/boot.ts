import { Layer } from 'effect';
import type { AnySetup, AppRuntime, Attachment } from '../../app/index.ts';
import { browser } from '../../routing/router/index.ts';
import { DATA_ID } from './document.ts';
import type { DrawnPage } from './document.ts';
import { partsOf } from './parts.ts';
import type { AnyParts, StartedWith } from './parts.ts';

/** The app, booted in the browser: `redraw` draws it again with new code, as after a hot reload. */
export interface Booted<App> {
  readonly redraw: (app: App) => void;
  readonly unmount: () => void;
}

export interface Running {
  readonly now: () => AppRuntime | null;
  readonly listen: (heard: () => void) => () => void;
}

export interface DrawnRoot<Element> {
  redraw(app: Element): void;
  unmount(): void;
}

export interface BrowserDrawing<Parts, Element> {
  app(parts: Parts, setup: AnySetup, running: Running): Element;
  hydrate(root: HTMLElement, app: Element): DrawnRoot<Element>;
  draw(root: HTMLElement, app: Element): DrawnRoot<Element>;
}

const drawnPage = (): DrawnPage | null => {
  const text = document.getElementById(DATA_ID)?.textContent;
  if (!text) return null;
  try {
    return JSON.parse(text) as DrawnPage;
  } catch {
    return null;
  }
};

const runningApp = (): Running & { readonly attach: Attachment } => {
  let now: AppRuntime | null = null;
  const heard = new Set<() => void>();
  const set = (next: AppRuntime | null) => {
    now = next;
    for (const hear of heard) hear();
  };
  return {
    now: () => now,
    listen: (hear) => {
      heard.add(hear);
      return () => void heard.delete(hear);
    },
    attach: (app) => {
      set(app);
      return () => set(null);
    },
  };
};

export const bootWith =
  <Parts extends AnyParts, Element>(drawing: BrowserDrawing<Parts, Element>) =>
  async (exported: StartedWith<Parts>): Promise<Booted<StartedWith<Parts>>> => {
    const parts = partsOf(exported);
    const root = document.getElementById('root');
    if (!root)
      throw new Error(
        '[@kestack/kabuki/start] the page has no #root: the Document draws its children in <body>',
      );
    const drawn = drawnPage();
    const url = `${location.pathname}${location.search}${location.hash}`;
    const prerendered =
      drawn !== null &&
      root.hasChildNodes() &&
      drawn.path === location.pathname;
    await parts.routed
      .preload(url, { data: !prerendered })
      .catch((error: unknown) =>
        console.warn('[@kestack/kabuki/start] could not preload', url, error),
      );
    const seed = prerendered ? drawn.data : undefined;
    const appOf = (parts: Parts): Element => {
      const { routed, layer, name, attach } = parts;
      const running = runningApp();
      const setup: AnySetup = {
        layer: Layer.mergeAll(
          layer ?? (Layer.empty as Layer.Layer<never>),
          browser(),
        ),
        input: () => routed.startAt(url, seed),
        ...(name && { name }),
        attach: [...(attach ?? []), running.attach],
      };
      return drawing.app(parts, setup, running);
    };
    const app = appOf(parts);
    const on = prerendered
      ? drawing.hydrate(root, app)
      : drawing.draw(root, app);
    return {
      redraw: (next) => on.redraw(appOf(partsOf(next))),
      unmount: () => on.unmount(),
    };
  };
