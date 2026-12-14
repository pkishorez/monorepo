import { Schema } from 'effect';
import { Route, Router } from '../../public.ts';

export const BlogIndex = Schema.Struct({ posts: Schema.Array(Schema.String) });

export const Post = Schema.Struct({
  title: Schema.String,
  at: Schema.DateTimeUtcFromString,
});

export const routes = Router.define(
  {
    Home: Route.at('/'),
    Projects: Route.at('/projects/:id', {
      params: { id: Schema.FiniteFromString },
      children: {
        Task: Route.at('/tasks/:task'),
        Files: Route.at('/files', {
          query: { sort: Schema.optionalKey(Schema.String) },
        }),
      },
    }),
    Blog: Route.at('/blog', {
      data: BlogIndex,
      metadata: { title: 'Blog', openGraph: { type: 'website' } },
      children: {
        Post: Route.at('/:slug', {
          data: Post,
          metadata: ({ params, data }) => ({
            title: data?.title ?? params.slug,
            openGraph: { title: params.slug },
          }),
        }),
        Latest: Route.at('/latest'),
      },
    }),
    Settings: Route.at('/settings', {
      query: {
        tab: Schema.optionalKey(Schema.String),
        page: Schema.optionalKey(Schema.FiniteFromString),
      },
    }),
    Docs: Route.at('/docs/*rest'),
  },
  {
    metadata: { title: 'Acme', description: 'Things' },
    notFound: { title: 'Not found', robots: 'noindex' },
    redirect: {
      '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }),
      '/old/*rest': (r, { rest }) => r.Docs({ rest }),
    },
  },
);
