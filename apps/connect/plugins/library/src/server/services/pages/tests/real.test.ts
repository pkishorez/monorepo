import type { Layer } from 'effect';
import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import { Pages } from '../contract/index.ts';
import { type Fetch, framedOf, pagesOver } from '../real/index.ts';

const readWith = (fetcher: Fetch, url = 'https://example.com/a/post') =>
  Effect.runPromise(
    Effect.flatMap(Pages, (pages) => pages.read(url)).pipe(
      Effect.provide(pagesOver(fetcher) as Layer.Layer<Pages>),
    ),
  );

const page =
  (html: string, type = 'text/html; charset=utf-8') =>
  () =>
    Promise.resolve(new Response(html, { headers: { 'content-type': type } }));

describe('reading a page', () => {
  it('prefers Open Graph, and makes every link absolute', async () => {
    expect(
      await readWith(
        page(`<html><head>
          <title>Plain title</title>
          <meta property="og:title" content="Tom &amp; Jerry&#39;s   post">
          <meta name="description" content='A short description.'>
          <meta property="og:image" content="/images/cover.png">
        </head><body><nav>Menu</nav><article><p>It starts&nbsp;here.</p>
          <script>let no;</script><p>And ends.</p></article><footer>Bye</footer></body></html>`),
      ),
    ).toEqual({
      title: "Tom & Jerry's post",
      about: 'A short description.',
      picture: 'https://example.com/images/cover.png',
      framed: true,
      why: null,
      blocks: [
        { kind: 'text', text: 'It starts here.' },
        { kind: 'text', text: 'And ends.' },
      ],
    });
  });

  it('falls back to the title tag, and reads the whole page', async () => {
    expect(
      await readWith(page('<title>\n  Just a title\n</title><p>Hi</p>')),
    ).toEqual({
      title: 'Just a title',
      about: null,
      picture: null,
      framed: true,
      why: null,
      blocks: [{ kind: 'text', text: 'Hi' }],
    });
  });

  it('keeps an article’s parts as they are, without its menus and buttons', async () => {
    const long = 'A paragraph long enough to be the article itself. '.repeat(
      12,
    );
    const { blocks } = await readWith(
      page(`<title>On quiet</title><body><article class="card"><p>Read next</p></article>
        <article><h1>On quiet</h1><p>${long}</p><h2>Why<a href="#why">#</a></h2>
        <ul><li>One <b>bold</b> thing</li><li><p>Two</p></li></ul>
        <blockquote><p>Said <em>softly</em>.</p></blockquote>
        <pre><code>let a = 1;\n  let b;</code></pre>
        <button>Share</button><p><a href="/x">Subscribe to our letter</a></p><h3>Related</h3></article></body>`),
    );
    expect(blocks).toEqual([
      { kind: 'text', text: long.trim() },
      { kind: 'heading', text: 'Why' },
      { kind: 'item', text: 'One bold thing' },
      { kind: 'item', text: 'Two' },
      { kind: 'quote', text: 'Said softly.' },
      { kind: 'code', text: 'let a = 1;\n  let b;' },
    ]);
  });

  it('starts a paragraph where a page leaves an empty line', async () => {
    const { blocks } = await readWith(
      page('<p>One<br>line.<br /><br>\n<font>Two.</font><br><br></p>'),
    );
    expect(blocks.map(({ text }) => text)).toEqual(['One line.', 'Two.']);
  });

  it('reads a page wrapped in a form, and leaves what is not a character', async () => {
    const { blocks } = await readWith(
      page('<form><p>Said &#99999999; &amp; done.</p></form>'),
    );
    expect(blocks).toEqual([
      { kind: 'text', text: 'Said &#99999999; & done.' },
    ]);
  });

  it.each(['<p', '<!--', '<script>', '<article><p>a', '<ul><li>', '&#'])(
    'is quick with a page that is only %s, over and over',
    async (bit) => {
      const started = Date.now();
      await readWith(
        page(bit.repeat(Math.floor((2 * 1024 * 1024) / bit.length))),
      );
      expect(Date.now() - started).toBeLessThan(4000);
    },
  );

  it('gives nothing for a public link that leads to a private address', async () => {
    const answer = new Response('<title>Router</title><p>Hi</p>', {
      headers: { 'content-type': 'text/html' },
    });
    Object.defineProperty(answer, 'url', { value: 'http://192.168.1.1/' });
    const found = await readWith(() => Promise.resolve(answer));
    expect(found).toMatchObject({ title: null, blocks: [] });
  });

  it.each([
    [{}, 'https://a.example.com', true],
    [{}, 'http://a.example.com', false],
    [{ 'x-frame-options': 'SAMEORIGIN' }, 'https://a.example.com', false],
    [
      { 'content-security-policy': "default-src 'self'" },
      'https://a.example.com',
      true,
    ],
    [
      {
        'content-security-policy':
          "default-src *; frame-ancestors 'self' https://b.example.com",
      },
      'https://a.example.com',
      false,
    ],
    [
      { 'content-security-policy': 'frame-ancestors https:' },
      'https://a.example.com',
      true,
    ],
  ])('with %j, %s can show in a frame: %s', (headers, url, framed) => {
    expect(framedOf(new Headers(headers as Record<string, string>), url)).toBe(
      framed,
    );
  });

  it('gives nothing, never a failure, for a page that fails, is not a page, or does not answer', async () => {
    const nothing = {
      title: null,
      about: null,
      picture: null,
      framed: false,
      why: null,
      blocks: [],
    };
    await expect(
      readWith(() => Promise.reject(new Error('offline'))),
    ).rejects.toThrow();
    expect(
      await readWith(() =>
        Promise.resolve(new Response('gone', { status: 404 })),
      ),
    ).toEqual({ ...nothing, why: 'There is no page at this link any more.' });
    expect(
      (
        await readWith(() =>
          Promise.resolve(new Response('no', { status: 403 })),
        )
      ).why,
    ).toContain('403');
    expect(await readWith(page('binary', 'video/mp4'))).toEqual(nothing);
  });

  it('gives up on a page that takes longer than fifteen seconds', async () => {
    const started = Date.now();
    const found = await Effect.runPromiseExit(
      Effect.flatMap(Pages, (pages) =>
        pages.read('https://slow.example.com'),
      ).pipe(
        Effect.provide(
          pagesOver(
            (_, init) =>
              new Promise((_resolve, reject) =>
                init.signal?.addEventListener('abort', () =>
                  reject(new Error('aborted')),
                ),
              ),
          ),
        ),
      ),
    );
    expect(Exit.isFailure(found)).toBe(true);
    expect(Date.now() - started).toBeGreaterThanOrEqual(14_900);
  }, 20_000);

  it('reads no more than three megabytes of a page', async () => {
    const filler = 'x'.repeat(3200 * 1024);
    expect(
      (await readWith(page(`<p>${filler}</p><title>Too far</title>`))).title,
    ).toBeNull();
  });
});

const pictureWith = (fetcher: Fetch, url = 'https://example.com/cover.png') =>
  Effect.runPromiseExit(
    Effect.flatMap(Pages, (pages) => pages.picture(url)).pipe(
      Effect.provide(pagesOver(fetcher) as Layer.Layer<Pages>),
    ),
  );

const image =
  (bytes: Uint8Array<ArrayBuffer>, type = 'image/png') =>
  () =>
    Promise.resolve(new Response(bytes, { headers: { 'content-type': type } }));

describe('keeping a picture', () => {
  it('keeps a small picture with its type', async () => {
    const found = await pictureWith(
      image(new Uint8Array([1, 2, 3]), 'image/jpeg; q=1'),
    );
    expect(Exit.isSuccess(found) && found.value).toEqual({
      bytes: new Uint8Array([1, 2, 3]),
      type: 'image/jpeg',
    });
  });

  it.each([
    ['a page', image(new Uint8Array([1]), 'text/html')],
    ['an svg', image(new Uint8Array([1]), 'image/svg+xml')],
    ['nothing', image(new Uint8Array(0))],
    ['more than two megabytes', image(new Uint8Array(2 * 1024 * 1024 + 1))],
    ['a failure', () => Promise.resolve(new Response('no', { status: 404 }))],
    ['no answer', () => Promise.reject(new Error('offline'))],
  ])('keeps nothing for %s', async (_, fetcher) => {
    expect(Exit.isFailure(await pictureWith(fetcher))).toBe(true);
  });

  it('never asks a private address, nor follows a link to one', async () => {
    let asked = 0;
    const counted: Fetch = () => {
      asked += 1;
      return Promise.resolve(new Response(new Uint8Array([1])));
    };
    expect(
      Exit.isFailure(await pictureWith(counted, 'http://192.168.1.1/a.png')),
    ).toBe(true);
    expect(
      Exit.isFailure(await pictureWith(counted, 'file:///etc/passwd')),
    ).toBe(true);
    expect(asked).toBe(0);
    const answer = new Response(new Uint8Array([1]), {
      headers: { 'content-type': 'image/png' },
    });
    Object.defineProperty(answer, 'url', { value: 'http://10.0.0.1/a.png' });
    expect(
      Exit.isFailure(await pictureWith(() => Promise.resolve(answer))),
    ).toBe(true);
  });
});
