import { Schema } from 'effect';

export const PAGES_MANIFEST_PATH = '_kabuki/pages.json';

/** One Static page the build drew, or the CDN Worker draws, as the Pages manifest lists it. */
export const PageEntry = Schema.Struct({
  path: Schema.String,
  route: Schema.String,
  html: Schema.String,
  data: Schema.Array(Schema.String),
  hash: Schema.String,
  title: Schema.optional(Schema.String),
  indexable: Schema.Boolean,
});
export type PageEntry = typeof PageEntry.Type;

/**
 * The Pages manifest, `/_kabuki/pages.json`: every Static page of a build,
 * so a PWA can keep or drop pages and a purge knows what exists.
 *
 * `html` is the file to fetch for a page (`/index.html` for `/`), `data` its
 * Static Data files root first, and `hash` the fnv1a of both, `''` when the
 * CDN Worker draws the pages (`cdn: true`).
 */
export const PagesManifest = Schema.Struct({
  version: Schema.Literal(1),
  build: Schema.String,
  builtAt: Schema.String,
  base: Schema.String,
  shell: Schema.String,
  cdn: Schema.Boolean,
  pages: Schema.Array(PageEntry),
});
export type PagesManifest = typeof PagesManifest.Type;

export const appBase = (base: string): string =>
  base.startsWith('/') ? (base.endsWith('/') ? base : `${base}/`) : '/';

export const atBase = (base: string, path: string): string =>
  `${appBase(base)}${path.replace(/^\//, '')}`;

export const pagesManifestUrl = (base: string): string =>
  `${base.endsWith('/') ? base : `${base}/`}${PAGES_MANIFEST_PATH}`;

export const pageFiles = (page: PageEntry): ReadonlyArray<string> => [
  page.html,
  ...page.data,
];

export const decodePagesManifest = Schema.decodeUnknownOption(PagesManifest);
