import { Effect, Layer } from 'effect';
import { type Page, PageAway, Pages } from './services.ts';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const NOTHING: Page = { title: null, about: null, picture: null, text: '' };

const PAGE_MAX_BYTES = 512 * 1024;

const TITLE_MAX = 300;

const DESCRIPTION_MAX = 1000;

const TEXT_MAX = 40_000;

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

export const pageOf = (html: string, base: string): Page => {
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
  return {
    title: tidy(
      content('og:title', 'twitter:title') ??
        /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1],
      TITLE_MAX,
    ),
    about: tidy(
      content('og:description', 'description', 'twitter:description'),
      DESCRIPTION_MAX,
    ),
    text: textOf(html),
    picture: absolute(
      content('og:image', 'og:image:url', 'twitter:image'),
      base,
    ),
  };
};

const UNREAD =
  /<(script|style|noscript|svg|nav|header|footer|aside|form|template)\b[\s\S]*?<\/\1>/gi;

const textOf = (html: string) => {
  const body = /<body\b[^>]*>([\s\S]*)/i.exec(html)?.[1] ?? html;
  const article = /<(article|main)\b[^>]*>([\s\S]*?)<\/\1>/i.exec(body)?.[2];
  return (
    tidy(
      (article ?? body)
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(UNREAD, ' ')
        .replace(/<[^>]*>/g, ' '),
      TEXT_MAX,
    ) ?? ''
  );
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

export const pagesOver = (fetcher: Fetch): Layer.Layer<Pages> =>
  Layer.succeed(Pages, {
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
        Effect.mapError(
          () =>
            new PageAway({
              why: 'Its page couldn’t be reached. Try it again.',
            }),
        ),
      ),
  });
