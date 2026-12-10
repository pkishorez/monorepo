import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { type Fetch, Meta, metaOver } from '../server.ts';

const readWith = (fetcher: Fetch, url = 'https://example.com/a/post') =>
  Effect.runPromise(
    Effect.flatMap(Meta, (meta) => meta.read(url)).pipe(
      Effect.provide(metaOver(fetcher) as Layer.Layer<Meta>),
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
          <link rel="icon" href="../icon.svg">
        </head></html>`),
      ),
    ).toEqual({
      title: "Tom & Jerry's post",
      description: 'A short description.',
      image: 'https://example.com/images/cover.png',
      icon: 'https://example.com/icon.svg',
    });
  });

  it('falls back to the title tag and the site favicon', async () => {
    expect(
      await readWith(page('<title>\n  Just a title\n</title><p>Hi</p>')),
    ).toEqual({
      title: 'Just a title',
      description: null,
      image: null,
      icon: 'https://example.com/favicon.ico',
    });
  });

  it('gives nothing, never a failure, for a page that fails, is not a page, or does not answer', async () => {
    const nothing = { title: null, description: null, icon: null, image: null };
    expect(await readWith(() => Promise.reject(new Error('offline')))).toEqual(
      nothing,
    );
    expect(
      await readWith(() =>
        Promise.resolve(new Response('gone', { status: 404 })),
      ),
    ).toEqual(nothing);
    expect(await readWith(page('binary', 'video/mp4'))).toEqual(nothing);
  });

  it('gives up on a page that takes longer than five seconds', async () => {
    const started = Date.now();
    const found = await Effect.runPromise(
      Effect.flatMap(Meta, (meta) =>
        meta.read('https://slow.example.com'),
      ).pipe(
        Effect.provide(
          metaOver(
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
    expect(found.title).toBeNull();
    expect(Date.now() - started).toBeGreaterThanOrEqual(4_900);
  }, 10_000);

  it('reads no more than half a megabyte of a page', async () => {
    const filler = 'x'.repeat(600 * 1024);
    expect(
      (await readWith(page(`<p>${filler}</p><title>Too far</title>`))).title,
    ).toBeNull();
  });
});
