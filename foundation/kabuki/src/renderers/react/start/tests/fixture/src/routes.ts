import { Schema } from 'effect';
import { Route, Router } from '../../../../../../shared/routing/public.ts';

export const BlogIndex = Schema.Struct({ posts: Schema.Array(Schema.String) });
export const Post = Schema.Struct({
  title: Schema.String,
  body: Schema.String,
});

export const routes = Router.define(
  {
    Home: Route.at('/'),
    Blog: Route.at('/blog', {
      data: BlogIndex,
      metadata: { title: 'Blog' },
      children: {
        Post: Route.at('/:slug', {
          data: Post,
          metadata: ({ params, data }) => ({
            title: data?.title ?? params.slug,
            description: `About ${params.slug}`,
          }),
        }),
      },
    }),
    Lab: Route.at('/lab'),
    Hidden: Route.at('/hidden', { metadata: { robots: 'noindex' } }),
    Settings: Route.at('/settings'),
  },
  {
    metadata: { title: 'Fixture' },
    notFound: { title: 'Not found', robots: 'noindex' },
    redirect: { '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }) },
  },
);
