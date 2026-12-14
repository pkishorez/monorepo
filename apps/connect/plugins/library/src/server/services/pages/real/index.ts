import { Effect, Layer } from 'effect';
import type { Block } from '../../../../actions.ts';
import { type Page, PageAway, Pages, type Picture } from '../contract/index.ts';
import { addressOf, type Resolve, resolveHere } from './address.ts';
import type { Fetch } from './pinned.ts';

const NOTHING: Page = {
  title: null,
  about: null,
  picture: null,
  framed: false,
  blocks: [],
  why: null,
};

const PAGE_MAX_BYTES = 3 * 1024 * 1024;

const PICTURE_MAX_BYTES = 2 * 1024 * 1024;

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

const LAST_POINT = 0x10ffff;

const decoded = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith('#')) {
      const hex = /^#x/i.test(name);
      const point = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      return point <= LAST_POINT ? String.fromCodePoint(point) : whole;
    }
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
    /([a-zA-Z:_-]{1,40})\s{0,9}=\s{0,9}("([^"]*)"|'([^']*)'|([^\s"'>]+))/g,
  ))
    found.set(name!.toLowerCase(), double ?? single ?? bare ?? '');
  return found;
};

interface Part {
  readonly raw: string;
  readonly name: string | null;
  readonly opens: boolean;
}

const RAW = /^(script|style|textarea|title)$/;

const partsOf = (html: string): ReadonlyArray<Part> => {
  const parts: Array<Part> = [];
  let raw: string | null = null;
  let comment = false;
  for (const part of html.split(/(<!--|-->|<[^<>]*>)/)) {
    if (part === '') continue;
    const tag = /^<(\/?)([a-z][a-z0-9]*)/i.exec(part);
    const name = tag?.[2]!.toLowerCase() ?? null;
    const opens = tag?.[1] === '';
    if (comment) {
      comment = part !== '-->';
      continue;
    }
    if (raw !== null && (name !== raw || opens)) {
      parts.push({ raw: part, name: null, opens: false });
      continue;
    }
    raw = opens && name !== null && RAW.test(name) ? name : null;
    comment = part === '<!--';
    if (name !== null || !/^<[!?]/.test(part))
      parts.push({ raw: part, name, opens });
  }
  return parts;
};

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

const OPEN_TO_ALL = /^(\*|https:|https:\/\/\*)$/;

export const framedOf = (headers: Headers, url: string) => {
  if (!url.startsWith('https://') || headers.has('x-frame-options'))
    return false;
  const ancestors = (headers.get('content-security-policy') ?? '')
    .split(/[;,]/)
    .map((rule) => rule.trim().split(/\s+/))
    .filter(([name]) => name?.toLowerCase() === 'frame-ancestors');
  return ancestors.every((rule) =>
    rule.slice(1).some((source) => OPEN_TO_ALL.test(source)),
  );
};

const titleIn = (parts: ReadonlyArray<Part>) => {
  const at = parts.findIndex(({ name }) => name === 'title');
  const text = parts[at + 1];
  return at === -1 || text === undefined || text.name !== null
    ? undefined
    : text.raw;
};

export const pageOf = (
  html: string,
  base: string,
): Omit<Page, 'framed' | 'why'> => {
  const parts = partsOf(html);
  const metas = parts
    .filter(({ name, opens }) => name === 'meta' && opens)
    .map(({ raw }) => attributesOf(raw));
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
  const title = tidy(
    content('og:title', 'twitter:title') ?? titleIn(parts),
    TITLE_MAX,
  );
  return {
    title,
    about: tidy(
      content('og:description', 'description', 'twitter:description'),
      DESCRIPTION_MAX,
    ),
    blocks: blocksOf(articleOf(parts), title),
    picture: absolute(
      content('og:image', 'og:image:url', 'twitter:image'),
      base,
    ),
  };
};

const UNREAD =
  /^(script|style|noscript|svg|nav|header|footer|aside|template|button|select|dialog|iframe|figcaption|video|audio|textarea|head|title)$/;

const MARKS = /\s*[#¶§]+$/;

const ARTICLE_LEAST = 500;

const TEXT_MAX = 200_000;

const LINKED_MOST = 0.7;

const LINKED_LENGTH = 120;

const BLOCKS =
  /^(p|div|section|article|main|ul|ol|dl|dt|dd|table|tr|hr|figure|details|summary|li|blockquote|pre|h[1-6])$/;

const LINES = /^(div|p|li|tr)$/;

const sizeOf = (parts: ReadonlyArray<Part>) =>
  parts.reduce(
    (size, { name, raw }) => (name === null ? size + raw.trim().length : size),
    0,
  );

const readable = (parts: ReadonlyArray<Part>) => {
  const closes = new Map<string, number>();
  parts.forEach(({ name, opens }, index) => {
    if (name !== null && !opens) closes.set(name, index);
  });
  let skipping: string | null = null;
  return parts.filter(({ name, opens }, index) => {
    if (skipping !== null) {
      if (name === skipping && !opens) skipping = null;
      return false;
    }
    if (name === null || !opens || !UNREAD.test(name)) return true;
    if ((closes.get(name) ?? -1) > index) skipping = name;
    return false;
  });
};

const insideOf = (parts: ReadonlyArray<Part>, wanted: string) => {
  const found: Array<ReadonlyArray<Part>> = [];
  let from: number | null = null;
  parts.forEach(({ name, opens }, index) => {
    if (name !== wanted) return;
    if (opens) from ??= index + 1;
    else if (from !== null) {
      found.push(parts.slice(from, index));
      from = null;
    }
  });
  return found
    .map((inside) => ({ inside, size: sizeOf(inside) }))
    .sort((a, b) => b.size - a.size)[0];
};

const articleOf = (parts: ReadonlyArray<Part>) => {
  const at = parts.findIndex(({ name }) => name === 'body');
  const body = readable(parts.slice(at + 1));
  return (
    [insideOf(body, 'article'), insideOf(body, 'main')].find(
      (found) => found !== undefined && found.size >= ARTICLE_LEAST,
    )?.inside ?? body
  );
};

const codeOf = (text: string) =>
  decoded(text)
    .replace(/\r/g, '')
    .replace(/^\s*\n|\s+$/g, '');

const blocksOf = (
  parts: ReadonlyArray<Part>,
  title: string | null,
): ReadonlyArray<Block> => {
  const found: Array<Block> = [];
  const depth = { pre: 0, blockquote: 0, li: 0, a: 0 };
  let heading = false;
  let text = '';
  let linked = 0;
  let size = 0;
  let broke = false;
  const flush = () => {
    const kind =
      depth.pre > 0
        ? 'code'
        : heading
          ? 'heading'
          : depth.blockquote > 0
            ? 'quote'
            : depth.li > 0
              ? 'item'
              : 'text';
    const plain = kind === 'code' ? codeOf(text) : (tidy(text, TEXT_MAX) ?? '');
    const said = kind === 'heading' ? plain.replace(MARKS, '') : plain;
    const menu =
      kind !== 'code' &&
      said.length < LINKED_LENGTH &&
      linked > said.length * LINKED_MOST;
    if (
      said !== '' &&
      !(menu && kind !== 'heading') &&
      !(kind === 'heading' && said === title) &&
      size < TEXT_MAX
    ) {
      found.push({ kind, text: said });
      size += said.length;
    }
    text = '';
    linked = 0;
  };
  for (const { raw, name, opens } of parts) {
    if (name === null) {
      text += raw;
      if (raw.trim() !== '') broke = false;
      if (depth.a > 0) linked += raw.trim().length;
      continue;
    }
    if (name === 'br') {
      if (broke && depth.pre === 0) flush();
      text += depth.pre > 0 ? '\n' : ' ';
      broke = true;
    }
    if (/^t[dh]$/.test(name)) text += ' ';
    if (depth.pre > 0 && !opens && LINES.test(name) && !text.endsWith('\n'))
      text += '\n';
    if (BLOCKS.test(name) && (depth.pre === 0 || name === 'pre')) flush();
    if (name in depth) {
      const key = name as keyof typeof depth;
      depth[key] = Math.max(0, depth[key] + (opens ? 1 : -1));
    }
    if (/^h[1-6]$/.test(name)) heading = opens;
  }
  flush();
  while (found.at(-1)?.kind === 'heading') found.pop();
  return found;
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

const AGENT = 'Mozilla/5.0 (compatible; Connect Library)';

const refusedWith = ({ status }: Response) =>
  status === 404 || status === 410
    ? 'There is no page at this link any more.'
    : `Its site didn’t let this Computer read it (${status}).`;

const isPage = (response: Response) =>
  /html|xml/i.test(response.headers.get('content-type') ?? 'text/html');

const NAMED_PRIVATE =
  /^(localhost|.*\.local|0\..*|10\..*|127\..*|169\.254\..*|192\.168\..*|172\.(1[6-9]|2\d|3[01])\..*|\[.*\])$/i;

const namesPrivate = (link: string) =>
  NAMED_PRIVATE.test(new URL(link).hostname);

const HOPS_MAX = 5;

const isLink = (url: URL) =>
  url.protocol === 'https:' || url.protocol === 'http:';

const fetchedOver =
  (fetcher: Fetch, resolve: Resolve) =>
  async (
    link: string,
    init: RequestInit,
    privateToo: boolean,
  ): Promise<{ readonly response: Response; readonly url: string } | null> => {
    let url = new URL(link);
    for (let hop = 0; hop <= HOPS_MAX; hop += 1) {
      if (!isLink(url)) return null;
      const at = await addressOf(url, resolve, privateToo);
      if (at === null) return null;
      const response = await fetcher(
        url.href,
        { ...init, redirect: 'manual' },
        at,
      );
      const location = response.headers.get('location');
      if (response.status < 300 || response.status > 399 || location === null)
        return { response, url: url.href };
      await response.body?.cancel().catch(() => undefined);
      url = new URL(location, url);
    }
    return null;
  };

const PICTURE_TYPE = /^image\/(png|jpeg|gif|webp|avif)$/;

const pictureIn = async (response: Response): Promise<Picture | null> => {
  const type = (response.headers.get('content-type') ?? '')
    .split(';')[0]!
    .trim()
    .toLowerCase();
  const size = Number(response.headers.get('content-length') ?? 0);
  if (!PICTURE_TYPE.test(type) || size > PICTURE_MAX_BYTES) return null;
  const reader = response.body?.getReader();
  if (reader === undefined) return null;
  const chunks: Array<Uint8Array> = [];
  let kept = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    kept += value.byteLength;
    if (kept > PICTURE_MAX_BYTES) return null;
    chunks.push(value);
  }
  const bytes = new Uint8Array(kept);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return kept === 0 ? null : { bytes, type };
};

const NO_PICTURE = 'Its picture couldn’t be kept.';

export const pagesOver = (
  fetcher: Fetch,
  resolve: Resolve = resolveHere,
): Layer.Layer<Pages> => {
  const fetched = fetchedOver(fetcher, resolve);
  return Layer.succeed(Pages, {
    picture: (url) =>
      Effect.tryPromise(async (signal) => {
        if (absolute(url, url) === null) return null;
        const got = await fetched(
          url,
          { signal, headers: { accept: 'image/*', 'user-agent': AGENT } },
          false,
        );
        if (got === null) return null;
        const found = got.response.ok ? await pictureIn(got.response) : null;
        await got.response.body?.cancel().catch(() => undefined);
        return found;
      }).pipe(
        Effect.timeout('15 seconds'),
        Effect.orElseSucceed(() => null),
        Effect.flatMap((found) =>
          found === null
            ? Effect.fail(new PageAway({ why: NO_PICTURE }))
            : Effect.succeed(found),
        ),
      ),
    read: (url) =>
      Effect.tryPromise(async (signal) => {
        const got = await fetched(
          url,
          {
            signal,
            headers: {
              accept: 'text/html,application/xhtml+xml',
              'user-agent': AGENT,
            },
          },
          namesPrivate(url),
        );
        if (got === null) return NOTHING;
        const { response, url: from } = got;
        if (!response.ok || !isPage(response)) {
          await response.body?.cancel().catch(() => undefined);
          return response.ok
            ? NOTHING
            : { ...NOTHING, why: refusedWith(response) };
        }
        return {
          ...pageOf(await capped(response), from),
          framed: framedOf(response.headers, from),
          why: null,
        };
      }).pipe(
        Effect.timeout('15 seconds'),
        Effect.mapError(
          () =>
            new PageAway({
              why: 'Its page couldn’t be reached. Try it again.',
            }),
        ),
      ),
  });
};

export { pinnedFetch } from './pinned.ts';
export type { Fetch } from './pinned.ts';
export type { Resolve } from './address.ts';
