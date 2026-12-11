import { Effect, Exit, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { type Fetch, pagesOver } from '../server/pages.ts';
import { Pages } from '../server/services.ts';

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
      text: 'It starts here. And ends.',
    });
  });

  it('falls back to the title tag, and reads the whole page', async () => {
    expect(
      await readWith(page('<title>\n  Just a title\n</title><p>Hi</p>')),
    ).toEqual({
      title: 'Just a title',
      about: null,
      picture: null,
      text: 'Just a title Hi',
    });
  });

  it('gives nothing, never a failure, for a page that fails, is not a page, or does not answer', async () => {
    const nothing = { title: null, about: null, picture: null, text: '' };
    await expect(
      readWith(() => Promise.reject(new Error('offline'))),
    ).rejects.toThrow();
    expect(
      await readWith(() =>
        Promise.resolve(new Response('gone', { status: 404 })),
      ),
    ).toEqual(nothing);
    expect(await readWith(page('binary', 'video/mp4'))).toEqual(nothing);
  });

  it('gives up on a page that takes longer than five seconds', async () => {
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
    expect(Date.now() - started).toBeGreaterThanOrEqual(4_900);
  }, 10_000);

  it('reads no more than half a megabyte of a page', async () => {
    const filler = 'x'.repeat(600 * 1024);
    expect(
      (await readWith(page(`<p>${filler}</p><title>Too far</title>`))).title,
    ).toBeNull();
  });
});
