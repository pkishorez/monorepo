import { Option } from 'effect';
import { describe, expect, it } from 'vitest';
import { decodePagesManifest, pageFiles, pagesManifestUrl } from '../index.ts';

const manifest = {
  version: 1,
  build: 'b1',
  builtAt: '2026-12-15T00:00:00.000Z',
  base: '/',
  shell: '/_shell.html',
  cdn: false,
  pages: [
    {
      path: '/blog/hello',
      route: 'Blog.Post',
      html: '/blog/hello.html',
      data: ['/_data/blog.json', '/_data/blog/hello.json'],
      hash: '0123456789abcdef',
      title: 'Hello',
      indexable: true,
    },
    {
      path: '/',
      route: 'Home',
      html: '/index.html',
      data: [],
      hash: '',
      indexable: false,
    },
  ],
};

describe('the Pages manifest', () => {
  it('reads what the build writes', () => {
    const read = Option.getOrThrow(decodePagesManifest(manifest));
    expect(read.pages.map((page) => page.route)).toEqual(['Blog.Post', 'Home']);
    expect(read.pages[1]?.title).toBeUndefined();
  });

  it('refuses another version or a page without its files', () => {
    expect(
      Option.isNone(decodePagesManifest({ ...manifest, version: 2 })),
    ).toBe(true);
    expect(
      Option.isNone(
        decodePagesManifest({
          ...manifest,
          pages: [{ path: '/', route: 'Home' }],
        }),
      ),
    ).toBe(true);
  });

  it('lists a page HTML first, then its Static Data root first', () => {
    const page = Option.getOrThrow(decodePagesManifest(manifest)).pages[0]!;
    expect(pageFiles(page)).toEqual([
      '/blog/hello.html',
      '/_data/blog.json',
      '/_data/blog/hello.json',
    ]);
  });

  it('is at _kabuki/pages.json under the base', () => {
    expect(pagesManifestUrl('/')).toBe('/_kabuki/pages.json');
    expect(pagesManifestUrl('/app')).toBe('/app/_kabuki/pages.json');
    expect(pagesManifestUrl('/app/')).toBe('/app/_kabuki/pages.json');
  });
});
