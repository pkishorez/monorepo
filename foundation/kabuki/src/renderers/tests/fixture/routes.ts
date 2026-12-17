import { Deferred, Effect, Layer, Schema } from 'effect';
import { Actor } from '../../../core/index.ts';
import {
  Navigation,
  Route,
  Router,
  StaticData,
  StaticDataError,
} from '../../../shared/routing/public.ts';
import { Start } from '../../../shared/start/static.ts';

export const BlogIndex = Schema.Struct({ posts: Schema.Array(Schema.String) });
export const Post = Schema.Struct({ title: Schema.String });

export const places = {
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
    metadata: { title: 'Blog', description: 'Posts' },
    children: {
      Post: Route.at('/:slug', {
        data: Post,
        metadata: ({ params, data }) => ({
          title: data?.title ?? params.slug,
        }),
      }),
    },
  }),
  Settings: Route.at('/settings', {
    query: { tab: Schema.optionalKey(Schema.String) },
  }),
};

export const routes = Router.define(
  {
    ...places,
    Lab: Route.at('/lab'),
    Broken: Route.at('/broken'),
  },
  {
    metadata: { title: 'Acme' },
    notFound: { title: 'Not found', robots: 'noindex' },
    redirect: { '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }) },
  },
);

export const ShellLive = Actor.define('Shell', {
  model: { clicks: Schema.Number },
  message: { Clicked: {} },
}).build({
  init: () => ({ model: { clicks: 0 } }),
  on: { Clicked: (_, { model }) => ({ model: { clicks: model.clicks + 1 } }) },
});

export const HomeLive = Actor.define('Home', {
  requires: [Navigation],
  message: { Go: {} },
}).build({
  on: {
    Go: () => ({ command: Router.push(routes.Settings({ tab: 'a' })) }),
  },
});

export const ProjectLive = Actor.define('Project', {
  props: { id: Schema.Number },
}).build({});

export const TaskLive = Actor.define('Task', {
  props: { task: Schema.String },
}).build({});

export const FilesLive = Actor.define('Files', {
  props: { sort: Schema.String },
}).build({});

export const PostLive = Actor.define('PostPage', {
  props: { title: Schema.String },
}).build({});

export const SettingsLive = Actor.define('SettingsPage', {
  props: { tab: Schema.String },
}).build({});

export const LabLive = Actor.define('LabPage', {}).build({});

export const BrokenLive = Actor.define('BrokenPage', {}).build({});

export const bareRoutes = Router.define({
  Top: Route.at('/top', {
    children: { Leaf: Route.at('/leaf', { params: {} }) },
  }),
});

export const TopLive = Actor.define('Top', {}).build({});

export const files: Record<string, unknown> = {
  '/_data/blog.json': { posts: ['hello', 'other'] },
  '/_data/blog/hello.json': { title: 'Hello' },
  '/_data/blog/other.json': { title: 'Other' },
};

export const fakeData = (options: { readonly held?: boolean } = {}) => {
  const asked: Array<string> = [];
  const preloaded: Array<string> = [];
  const waiting = new Map<string, Deferred.Deferred<void>>();
  const failing = new Set<string>();
  const gate = (url: string) => {
    let gate = waiting.get(url);
    if (!gate) waiting.set(url, (gate = Deferred.makeUnsafe<void>()));
    return gate;
  };
  const layer = Layer.succeed(StaticData, {
    get: (url) =>
      Effect.gen(function* () {
        asked.push(url);
        if (options.held) yield* Deferred.await(gate(url));
        if (failing.has(url) || !(url in files))
          return yield* new StaticDataError({
            reason: 'NotFound',
            url,
            message: `no ${url}`,
          });
        return files[url];
      }),
    preload: (url) => void preloaded.push(url),
  });
  return {
    layer,
    asked,
    preloaded,
    failing,
    release: (url: string) => Deferred.doneUnsafe(gate(url), Effect.void),
  };
};

export const until = async (test: () => boolean, ms = 1000) => {
  const start = Date.now();
  while (!test()) {
    if (Date.now() - start > ms) throw new Error('timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};

export const statics = Start.static(routes, {
  routes: {
    Projects: { prerender: false },
    Blog: { data: () => Effect.succeed({ posts: ['hello', 'other'] }) },
    'Blog.Post': {
      paths: () => Effect.succeed([{ slug: 'hello' }, { slug: 'other' }]),
      data: ({ slug }) =>
        slug === 'nope'
          ? Effect.fail(Start.notFound())
          : Effect.succeed({ title: slug === 'hello' ? 'Hello' : 'Other' }),
    },
  },
});
