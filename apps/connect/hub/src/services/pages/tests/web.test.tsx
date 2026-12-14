import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Bundle,
  BundleFile,
} from '@kestack/connect-cloud-contract/forward';
import type { Cloud } from '../../cloud/contract/index.ts';
import { framePolicyOf } from '../real/document.ts';
import { builtOver } from '../real/web.ts';

const CONNECT = 'https://connect.test';

const ENTRY = `<!doctype html>
<html><head>
<link rel="stylesheet" href="/assets/app.css">
<link rel="stylesheet" href="https://elsewhere.test/font.css">
<script type="module" src="/assets/app.js"></script>
</head><body><div id="root"></div></body></html>`;

const SOURCES: Readonly<Record<string, string>> = {
  'index.html': ENTRY,
  'assets/app.css': 'body { color: red }',
  'assets/app.js': 'document.title = "</script> done";',
  'assets/lazy.js': 'export const lazy = 1;',
  'assets/icon.png': 'png',
};

const encoded = (text: string) => new TextEncoder().encode(text);

const hex = (digest: ArrayBuffer) =>
  Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

const fileOf = async (path: string, text: string): Promise<BundleFile> => {
  const bytes = encoded(text);
  return {
    path,
    size: bytes.byteLength,
    sha256: hex(await crypto.subtle.digest('SHA-256', bytes)),
  };
};

const bundleOf = async (
  name: string,
  sources: Readonly<Record<string, string>>,
  entry = 'index.html',
): Promise<Bundle> => ({
  name,
  version: '1.0.0',
  entry,
  files: await Promise.all(
    Object.entries(sources).map(([path, text]) => fileOf(path, text)),
  ),
});

const cloudOver = (bundle: Bundle, served = SOURCES) => {
  const asked: string[] = [];
  const cloud = {
    bundle: () => Effect.succeed(bundle),
    bundleFile: (_at: unknown, file: BundleFile) =>
      Effect.sync(() => {
        asked.push(file.path);
        return encoded(served[file.path] ?? '');
      }),
  } as unknown as Cloud['Service'];
  return { cloud, asked };
};

let made: Blob[] = [];

beforeEach(() => {
  made = [];
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => {
        made.push(blob);
        return `blob:hub/${made.length}`;
      },
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

const pageOf = async (at = 0) =>
  new DOMParser().parseFromString(await made[at]!.text(), 'text/html');

const DATA_SCRIPT = 'data:text/javascript;base64,';

const codeOf = (script: Element | null | undefined) => {
  const src = script?.getAttribute('src') ?? '';
  expect(src.startsWith(DATA_SCRIPT)).toBe(true);
  return new TextDecoder().decode(
    Uint8Array.from(atob(src.slice(DATA_SCRIPT.length)), (letter) =>
      letter.charCodeAt(0),
    ),
  );
};

describe('the web page builder', () => {
  it('builds the page from the Bundle’s entry, inlined, behind a CSP', async () => {
    const { cloud, asked } = cloudOver(await bundleOf('notes', SOURCES));
    const built = await Effect.runPromise(
      builtOver(cloud, CONNECT)({ plugin: 'notes', account: 'ada' }),
    );
    expect(built).toEqual({ url: 'blob:hub/1', version: '1.0.0' });
    expect(made[0]?.type).toBe('text/html');
    expect(asked.toSorted()).toEqual([
      'assets/app.css',
      'assets/app.js',
      'index.html',
    ]);

    const page = await pageOf();
    expect(
      page
        .querySelector('meta[http-equiv="Content-Security-Policy"]')
        ?.getAttribute('content'),
    ).toBe(framePolicyOf(CONNECT, 'notes'));
    expect(
      page.querySelector('head style[data-file="assets/app.css"]')?.textContent,
    ).toBe('body { color: red }');
    const script = page.querySelector('body script[data-file="assets/app.js"]');
    expect(script?.getAttribute('type')).toBe('module');
    expect(script?.textContent).toBe('');
    expect(codeOf(script)).toBe(SOURCES['assets/app.js']);
    expect(script?.previousElementSibling?.id).toBe('root');
    expect(
      page
        .querySelector('meta[name="connect-plugin"]')
        ?.getAttribute('content'),
    ).toBe('notes');
  });

  it('lets a page load only its own Plugin’s file links as images and media, and nothing else', () => {
    const policy = Object.fromEntries(
      framePolicyOf(CONNECT, 'notes')
        .split('; ')
        .map((each) => {
          const [name, ...values] = each.split(' ');
          return [name, values.join(' ')];
        }),
    );
    expect(policy).toEqual({
      'default-src': "'none'",
      'script-src': "'unsafe-inline' data:",
      'style-src': "'unsafe-inline'",
      'img-src': 'data: blob: https://connect.test/p/notes/file/',
      'media-src': 'data: blob: https://connect.test/p/notes/file/',
      'font-src': 'data:',
      'connect-src': "'none'",
      'frame-src': "'none'",
      'worker-src': "'none'",
      'form-action': "'none'",
      'base-uri': "'none'",
    });
  });

  it('leaves the frame nothing to fetch', async () => {
    const { cloud } = cloudOver(await bundleOf('quiet', SOURCES));
    await Effect.runPromise(
      builtOver(cloud, CONNECT)({ plugin: 'quiet', account: 'ada' }),
    );
    const page = await pageOf();
    expect(
      page.querySelectorAll('[href], base, iframe, link, :not(script)[src]'),
    ).toHaveLength(0);
    for (const script of page.querySelectorAll('script[src]'))
      expect(script.getAttribute('src')?.startsWith(DATA_SCRIPT)).toBe(true);
  });

  it('runs every script exactly as written, whatever it holds', async () => {
    const nasty = [
      'const a = "</script><script>alert(1)</script>";',
      'const b = "<!-- not a comment";',
      'const c = `<!-- <script>`;',
      'const d = /<!--|<\\/script>/u.test(a + b + c);',
      'const e = /[<!--]/v.source;',
      'const f = String.raw`<!-- \\ </SCRIPT> ${d}`;',
      'export const g = "é ✓ 𝄞";',
    ].join('\n');
    const sources = {
      'index.html': '<script type="module" src="ui.mjs"></script>',
      'ui.mjs': nasty,
    };
    const { cloud } = cloudOver(await bundleOf('nasty', sources), sources);
    await Effect.runPromise(
      builtOver(cloud, CONNECT)({ plugin: 'nasty', account: 'ada' }),
    );
    const page = await pageOf();
    const scripts = page.querySelectorAll('script');
    expect(scripts).toHaveLength(1);
    expect(codeOf(scripts[0])).toBe(nasty);
    expect(
      page.querySelectorAll('body > *:not(#root):not(script)'),
    ).toHaveLength(0);
  });

  it('takes a script entry with the Bundle’s styles', async () => {
    const sources = { 'app.mjs': 'void 0;', 'app.css': 'p {}' };
    const { cloud, asked } = cloudOver(
      await bundleOf('script', sources, 'app.mjs'),
      sources,
    );
    await Effect.runPromise(
      builtOver(cloud, CONNECT)({ plugin: 'script', account: 'ada' }),
    );
    expect(asked.toSorted()).toEqual(['app.css', 'app.mjs']);
  });

  it('keeps a built page for the same account and the same files only', async () => {
    const { cloud, asked } = cloudOver(await bundleOf('kept', SOURCES));
    const build = builtOver(cloud, CONNECT);
    const one = await Effect.runPromise(
      build({ plugin: 'kept', account: 'ada' }),
    );
    const again = await Effect.runPromise(
      build({ plugin: 'kept', account: 'ada' }),
    );
    expect(again).toEqual(one);
    expect(asked).toHaveLength(3);
    const bobs = await Effect.runPromise(
      build({ plugin: 'kept', account: 'bob' }),
    );
    expect(bobs.url).not.toBe(one.url);
    const rebuilt = { ...SOURCES, 'assets/app.js': 'document.title = "new";' };
    const sameVersion = cloudOver(await bundleOf('kept', rebuilt), rebuilt);
    const fresh = await Effect.runPromise(
      builtOver(sameVersion.cloud, CONNECT)({ plugin: 'kept', account: 'ada' }),
    );
    expect(fresh.version).toBe(one.version);
    expect(fresh.url).not.toBe(one.url);
    expect(
      codeOf((await pageOf(made.length - 1)).querySelector('script')),
    ).toBe('document.title = "new";');
  });

  it('refuses a file that is not what the Bundle says', async () => {
    const { cloud } = cloudOver(await bundleOf('changed', SOURCES), {
      ...SOURCES,
      'assets/app.js': 'alert(1)',
    });
    const refused = await Effect.runPromise(
      Effect.flip(
        builtOver(cloud, CONNECT)({ plugin: 'changed', account: 'ada' }),
      ),
    );
    expect(refused).toMatchObject({
      _tag: 'PageRefused',
      why: 'changed changed while it downloaded. Try again.',
    });
    expect(made).toEqual([]);
  });

  it('refuses a page with no code to run', async () => {
    const sources = { 'index.html': '<p>hi</p>' };
    const { cloud } = cloudOver(await bundleOf('empty', sources), sources);
    const refused = await Effect.runPromise(
      Effect.flip(
        builtOver(cloud, CONNECT)({ plugin: 'empty', account: 'ada' }),
      ),
    );
    expect(refused).toMatchObject({ _tag: 'PageRefused' });
  });

  it('refuses an entry that needs a file the Bundle did not list', async () => {
    const sources = {
      'index.html': '<script type="module" src="./missing.js"></script>',
    };
    const { cloud } = cloudOver(await bundleOf('partial', sources), sources);
    const refused = await Effect.runPromise(
      Effect.flip(
        builtOver(cloud, CONNECT)({ plugin: 'partial', account: 'ada' }),
      ),
    );
    expect(refused).toMatchObject({
      _tag: 'PageRefused',
      why: 'partial’s page needs a file it didn’t list.',
    });
  });
});
