import { Deferred, Effect, Layer, Schema } from 'effect';
import type { ReactNode } from 'react';
import { Actor } from '../../../core/index.ts';
import type { LiveInstance, Runtime } from '../../../core/index.ts';
import { View } from '../../../react/index.ts';
import {
  Navigation,
  Route,
  Router,
  StaticData,
  StaticDataError,
} from '../public.ts';

export const BlogIndex = Schema.Struct({ posts: Schema.Array(Schema.String) });
export const Post = Schema.Struct({ title: Schema.String });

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

const Status = () => {
  const router = Router.useRouter<typeof routes>();
  return (
    <output
      data-navigating={router.navigating}
      data-back={router.canGoBack}
      data-forward={router.canGoForward}
      data-title={router.metadata.title}
    >
      {router.route?._tag ?? `lost ${router.notFound}`} {router.move.kind}
    </output>
  );
};

export const ShellView = View.make(ShellLive, () => (
  <main>
    <Status />
    <Router.Outlet fallback={<p>index</p>} />
  </main>
));
export const HomeView = View.make(HomeLive, () => (
  <p>
    home <Router.Link to={routes.Settings({})}>settings</Router.Link>{' '}
    <Router.Link to={routes.Blog.Post({ slug: 'hello' })}>hello</Router.Link>
  </p>
));
export const ProjectView = View.make(ProjectLive, ({ props }) => (
  <section>
    project {props.id} <Router.Outlet fallback={<p>project index</p>} />
  </section>
));
export const TaskView = View.make(TaskLive, ({ props }) => (
  <p>task {props.task}</p>
));
export const FilesView = View.make(FilesLive, ({ props }) => (
  <p>files by {props.sort}</p>
));
export const PostView = View.make(PostLive, ({ props }) => (
  <article>{props.title}</article>
));
export const SettingsView = View.make(SettingsLive, ({ props }) => (
  <p>
    settings {props.tab}{' '}
    <Router.Link to={routes.Settings({})} exact>
      here
    </Router.Link>
  </p>
));

const BlogChrome = ({
  children,
  match,
}: {
  readonly children: ReactNode;
  readonly match: { readonly data: { readonly posts: ReadonlyArray<string> } };
}) => (
  <div>
    blog of {match.data.posts.length} {children}
  </div>
);

export const App = Router.mount(routes, {
  view: ShellView,
  routes: {
    Home: { view: HomeView },
    Projects: {
      view: ProjectView,
      props: ({ params }) => ({ id: params.id }),
      routes: {
        Task: {
          view: TaskView,
          props: ({ params }) => ({ task: params.task }),
        },
        Files: {
          view: FilesView,
          props: ({ query }) => ({ sort: query.sort ?? 'name' }),
        },
      },
    },
    Blog: {
      layout: BlogChrome,
      pending: <p>loading blog</p>,
      routes: {
        Post: {
          view: PostView,
          props: ({ data }) => ({ title: data.title }),
          pending: <p>loading post</p>,
          error: ({ error, retry }) => (
            <button onClick={retry}>
              failed: {error instanceof Error ? error.message : ''}
            </button>
          ),
        },
      },
    },
    Settings: {
      view: SettingsView,
      props: ({ query }) => ({ tab: query.tab ?? 'general' }),
    },
  },
});

export const files: Record<string, unknown> = {
  '/_data/blog.json': { posts: ['hello', 'other'] },
  '/_data/blog/hello.json': { title: 'Hello' },
  '/_data/blog/other.json': { title: 'Other' },
};

export const fakeData = (options: { readonly held?: boolean } = {}) => {
  const asked: Array<string> = [];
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
    preload: () => {},
  });
  return {
    layer,
    asked,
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

export const appOf = (runtime: Runtime<any>) =>
  (runtime.root.children as Record<string, unknown>)[
    'app'
  ] as LiveInstance<any>;

export const kid = (
  instance: LiveInstance<any> | undefined,
  slot: string,
): LiveInstance<any> | undefined =>
  instance?.children[slot as never] as LiveInstance<any> | undefined;

export const model = (runtime: Runtime<any>) =>
  runtime.root.model as {
    readonly entries: ReadonlyArray<{ key: string; url: string }>;
    readonly at: number;
    readonly move: { readonly kind: string };
    readonly data: Record<string, { _tag: string }>;
  };
