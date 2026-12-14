import { describe, expect, it } from 'vitest';
import { tagsOf } from '../index.ts';
import { routes } from './fixture.ts';

const none = () => undefined;

describe('routes.metadata', () => {
  it('merges the root, then each level, openGraph by field', () => {
    expect(routes.metadata(routes.Blog(), none)).toEqual({
      title: 'Blog',
      description: 'Things',
      openGraph: { type: 'website' },
    });
    expect(routes.metadata(routes.Blog.Post({ slug: 'hello' }), none)).toEqual({
      title: 'hello',
      description: 'Things',
      openGraph: { type: 'website', title: 'hello' },
    });
    expect(routes.metadata(routes.Home(), none)).toEqual({
      title: 'Acme',
      description: 'Things',
    });
  });

  it('hands a Metadata function its decoded Static Data by data url', () => {
    const data = (url: string) =>
      url === '/_data/blog/hello.json'
        ? { title: 'Hello!', at: '2026-01-01T00:00:00.000Z' }
        : undefined;
    expect(
      routes.metadata(routes.Blog.Post({ slug: 'hello' }), data).title,
    ).toBe('Hello!');
  });

  it('puts notFound over the root for a page that is not found', () => {
    expect(routes.metadata(null, none)).toEqual({
      title: 'Not found',
      description: 'Things',
      robots: 'noindex',
    });
  });

  it('writes tags', () => {
    expect(tagsOf({ description: 'd', robots: 'noindex' })).toEqual([
      {
        tag: 'meta',
        attributes: { name: 'description', content: 'd', 'data-kabuki': '' },
      },
      {
        tag: 'meta',
        attributes: { name: 'robots', content: 'noindex', 'data-kabuki': '' },
      },
    ]);
  });
});
