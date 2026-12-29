import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Route, Router } from '../../public.ts';
import { routes } from './fixture.ts';

describe('routes.path', () => {
  it('writes a Route as its path and query', () => {
    expect(routes.path(routes.Home())).toBe('/');
    expect(routes.path(routes.Projects.Task({ id: 4, task: 'a/b c' }))).toBe(
      '/projects/4/tasks/a%2Fb%20c',
    );
    expect(routes.path(routes.Settings({ page: 2, tab: 'x y' }))).toBe(
      '/settings?tab=x+y&page=2',
    );
    expect(routes.path(routes.Docs({ rest: 'a/b c' }))).toBe('/docs/a/b%20c');
  });

  it('adds the hash, with or without its #', () => {
    expect(routes.path(routes.Blog(), { hash: 'top' })).toBe('/blog#top');
    expect(routes.path(routes.Blog(), { hash: '#top' })).toBe('/blog#top');
  });

  it('reads back every Route it writes', () => {
    const every = [
      routes.Home(),
      routes.Projects({ id: -1.5 }),
      routes.Projects.Task({ id: 4, task: 'ü/%?#' }),
      routes.Projects.Files({ id: 4 }),
      routes.Projects.Files({ id: 4, sort: 'a&b=c' }),
      routes.Blog(),
      routes.Blog.Post({ slug: 'hello world' }),
      routes.Blog.Latest(),
      routes.Settings(),
      routes.Settings({ tab: 'a', page: 3 }),
      routes.Docs({ rest: 'a/b/c' }),
    ];
    for (const route of every) {
      const path = routes.path(route);
      expect(routes.read(path)).toEqual({ _tag: 'Found', route, path });
    }
  });

  it('round-trips through the Schema as JSON', () => {
    const route = routes.Projects.Task({ id: 4, task: 'a' });
    const encoded = Schema.encodeSync(routes.schema)(route);
    expect(encoded).toEqual({
      _tag: 'Projects',
      params: { id: '4' },
      query: {},
      child: { _tag: 'Task', params: { task: 'a' }, query: {}, child: null },
    });
    expect(
      Schema.decodeUnknownSync(routes.schema)(
        JSON.parse(JSON.stringify(encoded)),
      ),
    ).toEqual(route);
  });
});

describe('base', () => {
  const based = Router.define(
    {
      Home: Route.at('/'),
      Blog: Route.at('/blog', {
        data: Schema.Struct({}),
        children: { Post: Route.at('/:slug') },
      }),
    },
    { base: 'app/' },
  );

  it('is normalised', () => {
    expect(based.base).toBe('/app');
    expect(Router.define({}, { base: '/' }).base).toBe('');
    expect(Router.define({}).base).toBe('');
  });

  it('prefixes every path and is read with or without it', () => {
    expect(based.path(based.Blog.Post({ slug: 'a' }))).toBe('/app/blog/a');
    expect(based.path(based.Home())).toBe('/app/');
    expect(based.read('/app/blog/a')).toEqual({
      _tag: 'Found',
      route: based.Blog.Post({ slug: 'a' }),
      path: '/app/blog/a',
    });
    expect(based.read('/app')).toMatchObject({
      _tag: 'Found',
      route: based.Home(),
    });
    expect(based.read('/blog/a')).toMatchObject({
      _tag: 'Found',
      path: '/app/blog/a',
    });
    expect(based.read('/application')).toEqual({
      _tag: 'NotFound',
      path: '/application',
    });
  });

  it('writes a path for text no URL can hold', () => {
    const path = based.path(based.Blog.Post({ slug: 'a\ud800' }));
    expect(path).toBe('/app/blog/a%EF%BF%BD');
  });

  it('prefixes data urls', () => {
    expect(based.dataOf(based.Blog.Post({ slug: 'a' }))).toEqual([
      { name: 'Blog', url: '/app/_data/blog.json' },
    ]);
  });
});
