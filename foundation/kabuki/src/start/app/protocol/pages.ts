import type { PlaceSchema, RenderMode } from '../../../routing/index.ts';

/** Where the server answers the Pages. */
export const PAGES = '/_kabuki/pages';
export const SHELL = '/_kabuki/shell';

/** One page of the app: a place a URL can end at. */
export interface PageInfo {
  /** Its dotted name, as the Loaders name it: `Blog.Post`. */
  readonly name: string;
  /** Its path as written from the root: `/blog/:slug`. */
  readonly path: string;
  /** Whether its path has params, so it is many URLs, not one. */
  readonly params: boolean;
  /**
   * How its first drawing is made, as the server does it: `static` when
   * every place the server draws is static, so it is the same for everyone
   * until the next deploy; `client` when the server draws none of it, so the
   * App Shell is all of it; `dynamic` otherwise.
   */
  readonly render: RenderMode;
}

/** What `GET /_kabuki/pages` answers. */
export interface Pages {
  /** The build that answers; `null` in dev. */
  readonly build: string | null;
  /** Where the App Shell is served. */
  readonly shell: string;
  readonly pages: ReadonlyArray<PageInfo>;
}

const renderOf = (modes: ReadonlyArray<RenderMode>): RenderMode => {
  const client = modes.indexOf('client');
  const here = client < 0 ? modes : modes.slice(0, client);
  if (here.length === 0) return 'client';
  return here.every((mode) => mode === 'static') ? 'static' : 'dynamic';
};

export const pagesOf = (
  every: ReadonlyArray<PlaceSchema>,
  paths: Readonly<Record<string, string>>,
  build: string | undefined,
  root: RenderMode = 'static',
): Pages => {
  const modes = new Map(every.map((place) => [place.name, place.render]));
  return {
    build: build ?? null,
    shell: SHELL,
    pages: every.map(({ name }) => {
      const path = paths[name] ?? '/';
      const parts = name.split('.');
      return {
        name,
        path,
        params: path.split('/').some((part) => part.startsWith(':')),
        render:
          root === 'client'
            ? 'client'
            : renderOf(
                parts.map((_, at) =>
                  modes.get(parts.slice(0, at + 1).join('.'))!,
                ),
              ),
      };
    }),
  };
};
