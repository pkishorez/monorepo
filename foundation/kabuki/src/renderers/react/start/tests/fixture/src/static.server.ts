import { Context, Effect, Layer } from 'effect';
import { Start } from '../../../../../../shared/start/static.ts';
import { posts, reads } from './posts.ts';
import { routes } from './routes.ts';

class Cms extends Context.Service<
  Cms,
  {
    readonly read: (
      slug: string,
    ) => { title: string; body: string } | undefined;
  }
>()('Fixture/Cms') {}

const CmsLive = Layer.succeed(Cms, {
  read: (slug) => {
    reads.count += 1;
    return posts[slug];
  },
});

export default Start.static(routes, {
  layer: CmsLive,
  routes: {
    Blog: { data: () => Effect.succeed({ posts: Object.keys(posts) }) },
    'Blog.Post': {
      paths: () => Effect.succeed(Object.keys(posts).map((slug) => ({ slug }))),
      data: ({ slug }) =>
        Effect.gen(function* () {
          const post = (yield* Cms).read(slug);
          return post ?? (yield* Effect.fail(Start.notFound()));
        }),
    },
    Settings: { prerender: false },
  },
});
