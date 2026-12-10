import { Data, Effect } from 'effect';
import { UI_CSS_FILE, UI_FILE } from '@kestack/connect-protocol/package';
import { KEY_HEADER } from '@kestack/connect-protocol/forward';
import type {
  PageCode,
  Reached,
} from '../../server/rpc/reach/contract/index.ts';
import { isPluginPage, type PluginPage } from './page.tsx';
import { importCode, type Lender } from './shared.ts';

export class CodeUnavailable extends Data.TaggedError('CodeUnavailable')<{
  readonly why: string;
  readonly away: boolean;
}> {}

export interface Loaded {
  readonly hash: string;
  readonly page: PluginPage;
  readonly css: string | null;
}

export interface CodeCache {
  readonly get: (hash: string, file: string) => Promise<string | null>;
  readonly put: (hash: string, file: string, text: string) => Promise<void>;
}

const CACHE = 'connect-page-code';

const cachedAt = (hash: string, file: string) =>
  new URL(`/connect-page-code/${hash}/${file}`, location.origin).toString();

export const browserCodeCache: CodeCache = {
  get: async (hash, file) => {
    try {
      const found = await (
        await caches.open(CACHE)
      ).match(cachedAt(hash, file));
      return found === undefined ? null : await found.text();
    } catch {
      return null;
    }
  },
  put: async (hash, file, text) => {
    try {
      await (
        await caches.open(CACHE)
      ).put(cachedAt(hash, file), new Response(text));
    } catch {
      return;
    }
  },
};

export const memoryCodeCache = (): CodeCache => {
  const kept = new Map<string, string>();
  return {
    get: (hash, file) => Promise.resolve(kept.get(`${hash}/${file}`) ?? null),
    put: (hash, file, text) => {
      kept.set(`${hash}/${file}`, text);
      return Promise.resolve();
    },
  };
};

const hex = (digest: ArrayBuffer) =>
  Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

const sha256 = async (bytes: ArrayBuffer) =>
  hex(await crypto.subtle.digest('SHA-256', bytes));

const withoutSlash = (url: string) => url.replace(/\/+$/, '');

export const keyFor = (code: PageCode, reached: Reached): string | null => {
  if (!code.withKey) return null;
  const base = withoutSlash(code.base);
  const owner = reached.computers.find(
    (computer) =>
      computer.url !== null && base.startsWith(withoutSlash(computer.url)),
  );
  return (owner ?? reached.computers[0])?.key ?? null;
};

export interface CodeOptions {
  readonly lender: Lender;
  readonly cache: CodeCache;
  readonly fetch?: typeof fetch;
}

const fileOf =
  (options: CodeOptions, code: PageCode, reached: Reached) =>
  async (file: string): Promise<string> => {
    const sha = code.files[file];
    if (sha === undefined)
      throw new CodeUnavailable({
        why: `Its Package has no ${file}.`,
        away: false,
      });
    const kept = await options.cache.get(code.hash, file);
    if (kept !== null) return kept;
    const key = keyFor(code, reached);
    const response = await (options.fetch ?? fetch)(
      `${withoutSlash(code.base)}/${file}`,
      key === null ? {} : { headers: { [KEY_HEADER]: key } },
    ).catch(() => {
      throw new CodeUnavailable({
        why: 'Its code could not be downloaded.',
        away: true,
      });
    });
    if (!response.ok)
      throw new CodeUnavailable({
        why: `Its ${file} answered ${response.status}.`,
        away: response.status >= 500,
      });
    const bytes = await response.arrayBuffer();
    if ((await sha256(bytes)) !== sha)
      throw new CodeUnavailable({
        why: `Its ${file} is not the file its Package names.`,
        away: false,
      });
    const text = new TextDecoder().decode(bytes);
    await options.cache.put(code.hash, file, text);
    return text;
  };

const failure = (cause: unknown) =>
  cause instanceof CodeUnavailable
    ? cause
    : new CodeUnavailable({
        why: `Its page did not load: ${cause instanceof Error ? cause.message : String(cause)}`,
        away: false,
      });

export const loadCode = (
  options: CodeOptions,
  code: PageCode,
  reached: Reached,
): Effect.Effect<Loaded, CodeUnavailable> =>
  Effect.tryPromise({
    try: async () => {
      const read = fileOf(options, code, reached);
      const [script, css] = await Promise.all([
        read(UI_FILE),
        code.files[UI_CSS_FILE] === undefined ? null : read(UI_CSS_FILE),
      ]);
      const page = await importCode(await options.lender.linked(script));
      if (!isPluginPage(page))
        throw new CodeUnavailable({
          why: `Its ${UI_FILE} does not export a page made with PluginUi.define.`,
          away: false,
        });
      return { hash: code.hash, page, css };
    },
    catch: failure,
  });
