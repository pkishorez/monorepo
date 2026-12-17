/* @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import {
  BrokenLive,
  FilesLive,
  HomeLive,
  LabLive,
  PostLive,
  ProjectLive,
  SettingsLive,
  ShellLive,
  TaskLive,
  TopLive,
  bareRoutes,
  routes,
} from '../../tests/fixture/routes.ts';
import { seen } from '../../tests/fixture/seen.ts';
import { Router } from '../routing/public.ts';
import { View } from '../view/public.ts';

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

export const ShellView = View.make(ShellLive, ({ model, send }) => {
  seen.blocker = Router.useBlocker(() => seen.blocks);
  return (
    <main>
      <Status />
      <button type="button" onClick={() => send({ _tag: 'Clicked' })}>
        clicked {model.clicks}
      </button>
      <Router.Outlet fallback={<p>index</p>} />
    </main>
  );
});

export const HomeView = View.make(HomeLive, () => (
  <p>
    home <Router.Link to={routes.Settings({})}>settings</Router.Link>{' '}
    <Router.Link to={routes.Blog.Post({ slug: 'hello' })}>hello</Router.Link>{' '}
    <Router.Link to={routes.Lab()}>lab</Router.Link>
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

const BrokenView = View.make(BrokenLive, () => {
  if (seen.breaks) throw seen.breaks;
  return <p>mended</p>;
});

const BlogChrome = ({
  children,
  match,
}: {
  readonly children: ComponentChildren;
  readonly match: { readonly data: { readonly posts: ReadonlyArray<string> } };
}) => (
  <div>
    blog of {match.data.posts.length} {children}
  </div>
);

const Failed = ({
  error,
  retry,
}: {
  readonly error: unknown;
  readonly retry: () => void;
}) => (
  <button type="button" onClick={retry}>
    failed: {error instanceof Error ? error.message : ''}
  </button>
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
          error: Failed,
        },
      },
    },
    Settings: {
      view: SettingsView,
      props: ({ query }) => ({ tab: query.tab ?? 'general' }),
    },
    Lab: { view: View.lazy(LabLive, () => import('./lab.tsx'), { id: 'lab' }) },
    Broken: { view: BrokenView, error: Failed },
  },
});

export const Bare = Router.mount(bareRoutes, {
  routes: {
    Top: {
      view: View.make(TopLive, () => <p>top</p>),
      routes: { Leaf: {} },
    },
  },
});
