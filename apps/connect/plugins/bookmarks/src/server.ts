import {
  Clock,
  Context,
  Effect,
  FiberSet,
  Layer,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { Plugin } from '@kestack/connect-plugin/server';
import { type Bookmark, BookmarkNotFound, NotALink } from './actions.ts';
import { BookmarksPlugin } from './plugin.ts';
import { bookmarksTable } from './tables.ts';

export interface Found {
  readonly title: string | null;
  readonly description: string | null;
  readonly icon: string | null;
  readonly image: string | null;
}

export class Meta extends Context.Service<
  Meta,
  { readonly read: (url: string) => Effect.Effect<Found> }
>()('Bookmarks/server/Meta') {}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const NOTHING: Found = {
  title: null,
  description: null,
  icon: null,
  image: null,
};

const PAGE_MAX_BYTES = 512 * 1024;

const TITLE_MAX = 300;

const DESCRIPTION_MAX = 1000;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const decoded = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith('#x') || name.startsWith('#X'))
      return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
    if (name.startsWith('#'))
      return String.fromCodePoint(Number.parseInt(name.slice(1), 10));
    return ENTITIES[name.toLowerCase()] ?? whole;
  });

const tidy = (text: string | undefined, max: number) => {
  if (text === undefined) return null;
  const clean = decoded(text).replace(/\s+/g, ' ').trim();
  return clean === '' ? null : clean.slice(0, max);
};

const attributesOf = (tag: string) => {
  const found = new Map<string, string>();
  for (const [, name, , double, single, bare] of tag.matchAll(
    /([a-zA-Z:_-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g,
  ))
    found.set(name!.toLowerCase(), double ?? single ?? bare ?? '');
  return found;
};

const elementsOf = (html: string, name: string) =>
  (html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) ?? []).map(attributesOf);

const absolute = (href: string | undefined, base: string) => {
  if (href === undefined || href.trim() === '') return null;
  try {
    const url = new URL(decoded(href.trim()), base);
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null;
  } catch {
    return null;
  }
};

const ICON_RELS = ['icon', 'shortcut icon', 'apple-touch-icon'];

export const pageOf = (html: string, base: string): Found => {
  const metas = elementsOf(html, 'meta');
  const content = (...keys: ReadonlyArray<string>) => {
    for (const key of keys) {
      const meta = metas.find(
        (each) =>
          (each.get('property') ?? each.get('name'))?.toLowerCase() === key,
      );
      const value = meta?.get('content');
      if (value !== undefined && value.trim() !== '') return value;
    }
    return undefined;
  };
  const icon = elementsOf(html, 'link').find((link) =>
    ICON_RELS.includes((link.get('rel') ?? '').toLowerCase().trim()),
  );
  return {
    title: tidy(
      content('og:title', 'twitter:title') ??
        /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1],
      TITLE_MAX,
    ),
    description: tidy(
      content('og:description', 'description', 'twitter:description'),
      DESCRIPTION_MAX,
    ),
    icon: absolute(icon?.get('href'), base) ?? absolute('/favicon.ico', base),
    image: absolute(content('og:image', 'og:image:url', 'twitter:image'), base),
  };
};

const capped = async (response: Response) => {
  const reader = response.body?.getReader();
  if (reader === undefined) return '';
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  while (size < PAGE_MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value.subarray(0, PAGE_MAX_BYTES - size), {
      stream: true,
    });
    size += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  return text;
};

const isPage = (response: Response) =>
  /html|xml/i.test(response.headers.get('content-type') ?? 'text/html');

export const metaOver = (fetcher: Fetch): Layer.Layer<Meta> =>
  Layer.succeed(Meta, {
    read: (url) =>
      Effect.tryPromise((signal) =>
        fetcher(url, {
          signal,
          redirect: 'follow',
          headers: { accept: 'text/html,application/xhtml+xml' },
        }).then(async (response) => {
          if (!response.ok || !isPage(response)) {
            await response.body?.cancel().catch(() => undefined);
            return NOTHING;
          }
          return pageOf(await capped(response), response.url || url);
        }),
      ).pipe(
        Effect.timeout('5 seconds'),
        Effect.orElseSucceed(() => NOTHING),
      ),
  });

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|igshid|mc_cid|mc_eid)$/i;

export const cleanLink = (given: string): string | null => {
  const text = given.trim();
  const written = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(written);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
  url.hash = '';
  url.search = new URLSearchParams(
    [...url.searchParams].filter(([key]) => !TRACKING.test(key)),
  ).toString();
  return url.href;
};

const siteOf = (url: URL) => url.hostname.replace(/^www\./, '');

const sameKey = (link: string) => {
  const url = new URL(link);
  return `${siteOf(url)}${url.port === '' ? '' : `:${url.port}`}${url.pathname.replace(/\/+$/, '')}${url.search}`;
};

const VIDEO_FILE = /\.(mp4|webm|mov|m3u8)$/i;

const YOUTUBE_PATH = /^\/(shorts|live|embed)\/[\w-]+/;

export const isVideoLink = (link: string): boolean => {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return false;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  if (host === 'youtube.com' || host === 'youtube-nocookie.com')
    return (
      (url.pathname === '/watch' && url.searchParams.has('v')) ||
      YOUTUBE_PATH.test(url.pathname)
    );
  if (host === 'youtu.be') return /^\/[\w-]+/.test(url.pathname);
  if (host === 'vimeo.com') return /^\/(.+\/)?\d+\/?$/.test(url.pathname);
  if (host === 'player.vimeo.com') return /^\/video\/\d+/.test(url.pathname);
  return VIDEO_FILE.test(url.pathname);
};

const titleOf = (url: URL) =>
  `${siteOf(url)}${url.pathname.replace(/\/+$/, '')}`;

const cleanTags = (tags: ReadonlyArray<string>) => [
  ...new Set(
    tags.map((tag) => tag.trim().toLowerCase()).filter((tag) => tag !== ''),
  ),
];

const LIST = 'bookmarks';

type Stored = Entity<Bookmark & { readonly list: string }>;

const bookmarkOf = ({ value }: Stored): Bookmark => ({
  id: value.id,
  url: value.url,
  title: value.title,
  description: value.description,
  icon: value.icon,
  image: value.image,
  site: value.site,
  tags: value.tags,
  read: value.read,
  video: value.video,
  savedAt: value.savedAt,
  metaFetchedAt: value.metaFetchedAt,
});

const newestFirst = (bookmarks: ReadonlyArray<Bookmark>) =>
  [...bookmarks].sort((a, b) => b.savedAt - a.savedAt);

const everyBookmark = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* bookmarksTable.entities.bookmarks.query(
      'primary',
      { pk: { list: LIST }, '>=': null },
      after === undefined ? {} : { after },
    );
    found.push(...items);
    after = items.at(-1);
    if (!hasMore || after === undefined) break;
  }
  return newestFirst(
    found.filter(({ meta }) => meta._d !== true).map(bookmarkOf),
  );
});

class Saved extends Context.Service<
  Saved,
  {
    readonly list: SubscriptionRef.SubscriptionRef<ReadonlyArray<Bookmark>>;
    readonly filling: FiberSet.FiberSet<void>;
  }
>()('Bookmarks/server/Saved') {}

const listed = Effect.flatMap(Saved, ({ list }) => SubscriptionRef.get(list));

const change = (
  edit: (bookmarks: ReadonlyArray<Bookmark>) => ReadonlyArray<Bookmark>,
) => Effect.flatMap(Saved, ({ list }) => SubscriptionRef.update(list, edit));

const replaced = (bookmark: Bookmark) =>
  change((bookmarks) =>
    bookmarks.map((each) => (each.id === bookmark.id ? bookmark : each)),
  );

const known = (id: string) =>
  Effect.flatMap(listed, (bookmarks) =>
    bookmarks.some((bookmark) => bookmark.id === id)
      ? Effect.void
      : Effect.fail(new BookmarkNotFound({ id })),
  );

const fill = (bookmark: Bookmark) =>
  Effect.gen(function* () {
    const found = yield* Effect.flatMap(Meta, (meta) =>
      meta.read(bookmark.url),
    );
    const bookmarkNow = bookmarkOf(
      yield* bookmarksTable.entities.bookmarks.getAndUpdate(
        { list: LIST, id: bookmark.id },
        {
          title: found.title ?? bookmark.title,
          description: found.description ?? bookmark.description,
          icon: found.icon,
          image: found.image,
          metaFetchedAt: yield* Clock.currentTimeMillis,
        },
      ),
    );
    yield* replaced(bookmarkNow);
  }).pipe(Effect.ignore);

const fillLater = (bookmark: Bookmark) =>
  Effect.flatMap(Saved, ({ filling }) =>
    Effect.asVoid(FiberSet.run(filling, fill(bookmark))),
  );

const opened = Layer.effect(
  Saved,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its bookmarks');
    const bookmarks = yield* Effect.orDie(everyBookmark);
    const saved = {
      list: yield* SubscriptionRef.make<ReadonlyArray<Bookmark>>(bookmarks),
      filling: yield* FiberSet.make<void>(),
    };
    yield* Effect.forEach(
      bookmarks.filter(({ metaFetchedAt }) => metaFetchedAt === null),
      (bookmark) =>
        fillLater(bookmark).pipe(Effect.provideService(Saved, saved)),
      { discard: true },
    );
    return saved;
  }),
);

const matches = (bookmark: Bookmark, words: ReadonlyArray<string>) => {
  const text = [
    bookmark.title,
    bookmark.description,
    bookmark.url,
    ...bookmark.tags,
  ]
    .join(' ')
    .toLowerCase();
  return words.every((word) => text.includes(word));
};

const edited = (id: string, edit: Partial<Bookmark>) =>
  Effect.gen(function* () {
    yield* known(id);
    const bookmark = bookmarkOf(
      yield* Effect.orDie(
        bookmarksTable.entities.bookmarks.getAndUpdate(
          { list: LIST, id },
          edit,
        ),
      ),
    );
    yield* replaced(bookmark);
    return bookmark;
  });

export const bookmarksServer = (meta: Layer.Layer<Meta>) =>
  Plugin.server(BookmarksPlugin, {
    layer: opened.pipe(Layer.provideMerge(meta)),
    handlers: {
      save_bookmark: ({ url, tags }) =>
        Effect.gen(function* () {
          const link = cleanLink(url);
          if (link === null) return yield* new NotALink({ url });
          const key = sameKey(link);
          const already = (yield* listed).find(
            (bookmark) => sameKey(bookmark.url) === key,
          );
          if (already !== undefined) return already;
          const at = new URL(link);
          const bookmark = bookmarkOf(
            yield* Effect.orDie(
              bookmarksTable.entities.bookmarks.insert({
                id: crypto.randomUUID(),
                list: LIST,
                url: link,
                title: titleOf(at),
                description: '',
                icon: null,
                image: null,
                site: siteOf(at),
                tags: cleanTags(tags ?? []),
                read: false,
                video: isVideoLink(link),
                savedAt: yield* Clock.currentTimeMillis,
                metaFetchedAt: null,
              }),
            ),
          );
          yield* change((bookmarks) => newestFirst([bookmark, ...bookmarks]));
          yield* fillLater(bookmark);
          return bookmark;
        }),
      list_bookmarks: ({ unread, tag }) =>
        Effect.map(listed, (bookmarks) => ({
          bookmarks: bookmarks.filter(
            (bookmark) =>
              (unread !== true || !bookmark.read) &&
              (tag === undefined || bookmark.tags.includes(tag.toLowerCase())),
          ),
        })),
      search_bookmarks: ({ text }) =>
        Effect.map(listed, (bookmarks) => {
          const words = text.toLowerCase().split(/\s+/);
          return {
            bookmarks: bookmarks.filter((bookmark) => matches(bookmark, words)),
          };
        }),
      set_read: ({ id, read }) => edited(id, { read }),
      set_tags: ({ id, tags }) => edited(id, { tags: cleanTags(tags) }),
      remove_bookmark: ({ id }) =>
        Effect.gen(function* () {
          yield* known(id);
          yield* Effect.orDie(
            bookmarksTable.entities.bookmarks.delete({ list: LIST, id }),
          );
          yield* change((bookmarks) =>
            bookmarks.filter((bookmark) => bookmark.id !== id),
          );
          return { removed: id };
        }),
      watch: () =>
        Stream.unwrap(
          Effect.map(Saved, ({ list }) => SubscriptionRef.changes(list)),
        ),
    },
  });

export default bookmarksServer(
  metaOver((url, init) => globalThis.fetch(url, init)),
);
