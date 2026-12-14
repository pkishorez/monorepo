import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Route, Router } from '../../public.ts';
import { decodeData } from '../index.ts';
import { Post, routes } from './fixture.ts';

describe('routes.dataOf', () => {
  it('lists each level with Static Data, root first', () => {
    expect(routes.dataOf(routes.Blog.Post({ slug: 'hello' }))).toEqual([
      { name: 'Blog', url: '/_data/blog.json' },
      { name: 'Blog.Post', url: '/_data/blog/hello.json' },
    ]);
    expect(routes.dataOf(routes.Blog.Latest())).toEqual([
      { name: 'Blog', url: '/_data/blog.json' },
    ]);
    expect(routes.dataOf(routes.Projects({ id: 1 }))).toEqual([]);
  });

  it('encodes each param segment and names the root index', () => {
    const site = Router.define({
      Home: Route.at('/', {
        data: Schema.Struct({}),
        children: { Page: Route.at('/:name', { data: Schema.Struct({}) }) },
      }),
    });
    expect(site.dataOf(site.Home.Page({ name: 'a b/c' }))).toEqual([
      { name: 'Home', url: '/_data/index.json' },
      { name: 'Home.Page', url: '/_data/a%20b%2Fc.json' },
    ]);
  });
});

describe('decodeData', () => {
  it('decodes by the Schema, once per JSON object', () => {
    const json = { title: 'Hi', at: '2026-01-01T00:00:00.000Z' };
    const first = decodeData(Post, json);
    expect(first).toMatchObject({ title: 'Hi' });
    expect(decodeData(Post, json)).toBe(first);
    expect(decodeData(Post, { title: 1 })).toBeUndefined();
    expect(decodeData(Post, undefined)).toBeUndefined();
  });
});
