import { Context, Effect, Layer } from 'effect';
import { describe, it } from 'vitest';
import { Start } from '../../../../shared/start/static.ts';
import { routes } from './fixture/src/routes.ts';

class Cms extends Context.Service<Cms, { readonly n: number }>()('Cms') {}

const blog = () => Effect.succeed({ posts: ['hello'] });
const withCms = () =>
  Effect.gen(function* () {
    const cms = yield* Cms;
    return { posts: [String(cms.n)] };
  });

describe('Start.static', () => {
  it('types each Route by its dotted name, its params, Static Data and Layer', () => {
    Start.static(routes, {
      routes: {
        Blog: { data: blog },
        'Blog.Post': {
          paths: () => Effect.succeed([{ slug: 'hello' }]),
          data: (params) => Effect.succeed({ title: params.slug, body: '' }),
        },
        Settings: { prerender: false },
      },
    });
    Start.static(routes, {
      layer: Layer.succeed(Cms, { n: 1 }),
      routes: {
        Blog: { data: withCms },
        'Blog.Post': {
          data: ({ slug }) => Effect.succeed({ title: slug, body: '' }),
        },
      },
    });
  });

  it('is a type error to leave out Static Data, give the wrong shape, list paths of a Route with no params or name no Route', () => {
    Start.static(routes, {
      // @ts-expect-error Blog has Static Data, and says nothing of it
      routes: {
        'Blog.Post': {
          data: ({ slug }) => Effect.succeed({ title: slug, body: '' }),
        },
      },
    });
    Start.static(routes, {
      routes: {
        Blog: { data: blog },
        // @ts-expect-error a post has a body
        'Blog.Post': { data: ({ slug }) => Effect.succeed({ title: slug }) },
      },
    });
    Start.static(routes, {
      routes: {
        Blog: { data: blog },
        'Blog.Post': {
          data: ({ slug }) => Effect.succeed({ title: slug, body: '' }),
        },
        // @ts-expect-error Home has no params to list
        Home: { paths: () => Effect.succeed([{}]) },
      },
    });
    Start.static(routes, {
      routes: {
        Blog: { data: blog },
        'Blog.Post': {
          data: ({ slug }) => Effect.succeed({ title: slug, body: '' }),
        },
        // @ts-expect-error there is no such Route
        Nowhere: { prerender: false },
      },
    });
  });
});
