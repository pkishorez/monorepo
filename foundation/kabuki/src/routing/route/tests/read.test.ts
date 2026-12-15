import { describe, expect, it } from 'vitest';
import { routes } from './fixture.ts';

describe('routes.read', () => {
  it('reads the root, a parent as its own index, and a nested child', () => {
    expect(routes.read('/')).toEqual({
      _tag: 'Found',
      route: routes.Home(),
      path: '/',
    });
    expect(routes.read('/projects/4')).toEqual({
      _tag: 'Found',
      route: { _tag: 'Projects', params: { id: 4 }, query: {}, child: null },
      path: '/projects/4',
    });
    expect(routes.read('/projects/4/tasks/a%20b')).toEqual({
      _tag: 'Found',
      route: {
        _tag: 'Projects',
        params: { id: 4 },
        query: {},
        child: {
          _tag: 'Task',
          params: { task: 'a b' },
          query: {},
          child: null,
        },
      },
      path: '/projects/4/tasks/a%20b',
    });
  });

  it('ignores the origin and the hash', () => {
    expect(routes.read('https://acme.dev/blog#top')).toMatchObject({
      _tag: 'Found',
      route: routes.Blog(),
    });
  });

  it('prefers a static segment to a param', () => {
    expect(routes.read('/blog/latest')).toMatchObject({
      route: routes.Blog.Latest(),
    });
    expect(routes.read('/blog/hello')).toMatchObject({
      route: routes.Blog.Post({ slug: 'hello' }),
    });
  });

  it('decodes the query a Route declares', () => {
    expect(routes.read('/settings?tab=a&page=2')).toMatchObject({
      _tag: 'Found',
      route: routes.Settings({ tab: 'a', page: 2 }),
      path: '/settings?tab=a&page=2',
    });
    expect(routes.read('/projects/4/files?sort=name')).toMatchObject({
      _tag: 'Found',
      route: routes.Projects.Files({ id: 4, sort: 'name' }),
    });
  });

  it('says NotFound for a path that names no Route, or a param that does not decode', () => {
    expect(routes.read('/nowhere/at/all?x=1')).toEqual({
      _tag: 'NotFound',
      path: '/nowhere/at/all',
    });
    expect(routes.read('/projects/four')).toEqual({
      _tag: 'NotFound',
      path: '/projects/four',
    });
    expect(routes.read('/projects/%E0%A4%A')).toMatchObject({
      _tag: 'NotFound',
    });
    expect(routes.read('/docs')).toMatchObject({ _tag: 'NotFound' });
  });

  it('redirects a URL written another way to its canonical Route', () => {
    const settings = { _tag: 'Redirect', to: routes.Settings({ tab: 'a' }) };
    expect(routes.read('/settings/?tab=a')).toEqual(settings);
    expect(routes.read('/settings?tab=a&page=x')).toEqual(settings);
    expect(routes.read('//settings?tab=a')).toEqual(settings);
    expect(routes.read('/projects/04')).toEqual({
      _tag: 'Redirect',
      to: routes.Projects({ id: 4 }),
    });
    expect(routes.read('/settings?tab=a&page=02&tab=b')).toEqual({
      _tag: 'Redirect',
      to: routes.Settings({ tab: 'a', page: 2 }),
    });
  });

  it('keeps a query field no Route declares in its place, and declared ones as written beside it', () => {
    expect(routes.read('/settings?tab=a&unknown=1')).toEqual({
      _tag: 'Found',
      route: { ...routes.Settings({ tab: 'a' }), search: 'tab=a&unknown=1' },
      path: '/settings?tab=a&unknown=1',
    });
    expect(routes.read('/settings?page=2&unknown&tab=a')).toEqual({
      _tag: 'Found',
      route: {
        ...routes.Settings({ tab: 'a', page: 2 }),
        search: 'page=2&unknown&tab=a',
      },
      path: '/settings?page=2&unknown&tab=a',
    });
    expect(routes.read('/settings?page=2&tab=a')).toEqual({
      _tag: 'Redirect',
      to: routes.Settings({ tab: 'a', page: 2 }),
    });
  });

  it('follows the redirects it was given', () => {
    expect(routes.read('/posts/hello')).toEqual({
      _tag: 'Redirect',
      to: routes.Blog.Post({ slug: 'hello' }),
    });
    expect(routes.read('/old/a/b')).toEqual({
      _tag: 'Redirect',
      to: routes.Docs({ rest: 'a/b' }),
    });
  });

  it('reads a splat as the rest of the path', () => {
    expect(routes.read('/docs/guide/start%20here')).toEqual({
      _tag: 'Found',
      route: routes.Docs({ rest: 'guide/start here' }),
      path: '/docs/guide/start%20here',
    });
  });
});
