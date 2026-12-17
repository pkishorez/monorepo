import { describe, expect, it } from 'vitest';
import { Route, Router } from '../../public.ts';
import { routes } from './fixture.ts';

describe('Router.define', () => {
  it('lists every Route, root first', () => {
    expect(
      routes.list.map((info) => [
        info.name,
        info.pattern,
        info.params,
        info.hasData,
      ]),
    ).toEqual([
      ['Home', '/', [], false],
      ['Projects', '/projects/:id', ['id'], false],
      ['Projects.Task', '/projects/:id/tasks/:task', ['id', 'task'], false],
      ['Projects.Files', '/projects/:id/files', ['id'], false],
      ['Blog', '/blog', [], true],
      ['Blog.Post', '/blog/:slug', ['slug'], true],
      ['Blog.Latest', '/blog/latest', [], false],
      ['Settings', '/settings', [], false],
      ['Docs', '/docs/*rest', ['rest'], false],
    ]);
    expect(routes.Blog.Post.info).toMatchObject({
      name: 'Blog.Post',
      key: 'Post',
      parent: 'Blog',
    });
  });

  it('fails on two Routes at one pattern, naming both', () => {
    expect(() =>
      Router.define({
        A: Route.at('/a/:x'),
        B: Route.at('/b', { children: {} }),
        C: Route.at('/a/:y'),
      }),
    ).toThrow('A and C are both at /a/:y');
  });

  it('fails on a child at /', () => {
    expect(() =>
      Router.define({ A: Route.at('/a', { children: { B: Route.at('/') } }) }),
    ).toThrow('A.B is at /');
  });

  it('fails on a name used twice on the way from the root', () => {
    expect(() =>
      // @ts-expect-error id is written twice
      Router.define({
        A: Route.at('/a/:id', { children: { B: Route.at('/b/:id') } }),
      }),
    ).toThrow('A.B names id twice');
  });

  it('fails on a splat that is not last, and a key that is not PascalCase', () => {
    expect(() =>
      Router.define({
        A: Route.at('/a/*rest', { children: { B: Route.at('/b') } }),
      }),
    ).toThrow('not its last segment');
    expect(() => Router.define({ home: Route.at('/') })).toThrow('PascalCase');
  });
});
