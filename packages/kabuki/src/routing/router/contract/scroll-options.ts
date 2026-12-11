/** How an element is scrolled into view, as `Element.scrollIntoView` takes it. */
export type HashScroll =
  | boolean
  | {
      readonly behavior?: 'auto' | 'instant' | 'smooth';
      readonly block?: 'start' | 'center' | 'end' | 'nearest';
      readonly inline?: 'start' | 'center' | 'end' | 'nearest';
    };

/** Where an app is, as scroll restoration reads it. */
export interface ScrollLocation<Route = { readonly _tag: string }> {
  readonly route: Route;
  /** Its path and query, as written in the URL. */
  readonly path: string;
  /** The key of its history entry. */
  readonly key: string;
}

/** Scroll restoration's options on `Router.view`, named as TanStack Router's. */
export interface ScrollRestorationOptions<Route = { readonly _tag: string }> {
  /** Whether it restores scroll at all, or where: off unless said. */
  readonly scrollRestoration?:
    | boolean
    | ((options: { readonly route: Route }) => boolean);
  /** What positions are kept under: the entry's key unless said, its `path` to keep one per URL. */
  readonly getScrollRestorationKey?: (
    location: ScrollLocation<Route>,
  ) => string;
  /** Elements, by selector or function, that go to the top on a move to a new entry rather than keep where they were. */
  readonly scrollToTopSelectors?: ReadonlyArray<
    string | (() => Element | null | undefined)
  >;
  /** How it scrolls: `instant`, `smooth` or `auto`. */
  readonly scrollRestorationBehavior?: 'auto' | 'instant' | 'smooth';
  /** How a hash's element is scrolled into view when a move does not say: `true` unless said. */
  readonly defaultHashScrollIntoView?: HashScroll;
}
