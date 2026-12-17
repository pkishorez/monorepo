import type { AnyRoute, MoveOptions, RouterModel } from '../router/index.ts';
import { entryOf } from './frame.ts';
import type { Frame } from './frame.ts';

/** What a Link takes, beside the attributes its renderer puts on the `<a>`. */
export interface LinkOptions extends MoveOptions {
  /** Where it goes: a Route, never a string. */
  readonly to: AnyRoute;
  readonly replace?: boolean;
  /** When it loads its Route's lazy Views and Static Data: on hover or focus, once in view, or never. */
  readonly preload?: 'intent' | 'viewport' | false;
  /** `data-active` only for this very Route, not one under it. */
  readonly exact?: boolean;
}

const sameParams = (a: AnyRoute, b: AnyRoute) =>
  JSON.stringify((a as { params?: unknown }).params) ===
  JSON.stringify((b as { params?: unknown }).params);

const under = (
  current: AnyRoute | null,
  to: AnyRoute,
  exact: boolean,
): boolean => {
  if (!current || current._tag !== to._tag || !sameParams(current, to))
    return false;
  const below = (to as { child?: AnyRoute | null }).child ?? null;
  const here = (current as { child?: AnyRoute | null }).child ?? null;
  return below === null ? !exact || here === null : under(here, below, exact);
};

type Click = Pick<
  MouseEvent,
  | 'altKey'
  | 'button'
  | 'ctrlKey'
  | 'defaultPrevented'
  | 'metaKey'
  | 'preventDefault'
  | 'shiftKey'
>;

const isPlain = (event: Click, target: string | undefined) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey &&
  (!target || target === '_self');

export interface DrawnLink {
  readonly href: string;
  readonly active: boolean;
  click(event: Click, target?: string): void;
}

export const linkOf = (
  { moves }: Frame,
  model: RouterModel,
  { to, replace = false, hash, resetScroll, exact = false }: LinkOptions,
): DrawnLink => ({
  href: moves.href(to, hash === undefined ? {} : { hash }),
  active: under(entryOf(model).route, to, exact),
  click: (event, target) => {
    if (!isPlain(event, target)) return;
    event.preventDefault();
    const options = {
      ...(hash === undefined ? {} : { hash }),
      ...(resetScroll === undefined ? {} : { resetScroll }),
    };
    if (replace) moves.replace(to, options);
    else moves.push(to, options);
  },
});

const INTENT = 50;

export interface LinkPreload {
  mouseenter(): void;
  mouseleave(): void;
  focus(): void;
  touchstart(): void;
  watch(link: Element): () => void;
  stop(): void;
}

export const linkPreload = (
  now: () => {
    readonly frame: Frame;
    readonly link: Pick<LinkOptions, 'to' | 'preload'>;
  },
): LinkPreload => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wanted = (when: 'intent' | 'viewport') =>
    (now().link.preload ?? 'intent') === when;
  const load = () => {
    const { frame, link } = now();
    frame.moves.preload(link.to);
  };
  const intend = () => {
    if (wanted('intent')) load();
  };
  const stop = () => clearTimeout(timer);
  return {
    mouseenter: () => {
      if (!wanted('intent')) return;
      stop();
      timer = setTimeout(intend, INTENT);
    },
    mouseleave: stop,
    focus: intend,
    touchstart: intend,
    watch: (link) => {
      if (!wanted('viewport') || typeof IntersectionObserver === 'undefined')
        return () => {};
      const seen = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        load();
      });
      seen.observe(link);
      return () => seen.disconnect();
    },
    stop,
  };
};
