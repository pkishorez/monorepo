export type HashScroll =
  | boolean
  | {
      readonly behavior?: 'auto' | 'instant' | 'smooth';
      readonly block?: 'start' | 'center' | 'end' | 'nearest';
      readonly inline?: 'start' | 'center' | 'end' | 'nearest';
    };

export interface ScrollLocation<Route = { readonly _tag: string }> {
  readonly route: Route;
  readonly path: string;
  readonly key: string;
}

export interface ScrollRestorationOptions<Route = { readonly _tag: string }> {
  readonly scrollRestoration?:
    | boolean
    | ((options: { readonly route: Route }) => boolean);
  readonly getScrollRestorationKey?: (
    location: ScrollLocation<Route>,
  ) => string;
  readonly scrollToTopSelectors?: ReadonlyArray<
    string | (() => Element | null | undefined)
  >;
  readonly scrollRestorationBehavior?: 'auto' | 'instant' | 'smooth';
  readonly defaultHashScrollIntoView?: HashScroll;
}
