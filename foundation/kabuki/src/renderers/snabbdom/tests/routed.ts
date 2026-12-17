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
import { View, h } from '../view/public.ts';

const status = () =>
  View.part((self) => {
    const router = Router.state<typeof routes>(self);
    return h(
      'output',
      {
        dataset: {
          navigating: String(router.navigating),
          back: String(router.canGoBack),
          forward: String(router.canGoForward),
          title: String(router.metadata.title),
        },
      },
      `${router.route?._tag ?? `lost ${router.notFound}`} ${router.move.kind}`,
    );
  });

export const ShellView = View.make(ShellLive, (self) => {
  seen.blocker = Router.blocker(self, () => seen.blocks);
  const { model, send } = self;
  return h('main', [
    status(),
    h(
      'button',
      {
        attrs: { type: 'button' },
        on: { click: () => send({ _tag: 'Clicked' }) },
      },
      `clicked ${model.clicks}`,
    ),
    Router.outlet(h('p', 'index')),
  ]);
});

export const HomeView = View.make(HomeLive, () =>
  h('p', [
    'home ',
    Router.link({ to: routes.Settings({}) }, 'settings'),
    ' ',
    Router.link({ to: routes.Blog.Post({ slug: 'hello' }) }, 'hello'),
    ' ',
    Router.link({ to: routes.Lab() }, 'lab'),
  ]),
);

export const ProjectView = View.make(ProjectLive, ({ props }) =>
  h('section', [
    `project ${props.id} `,
    Router.outlet(h('p', 'project index')),
  ]),
);

export const TaskView = View.make(TaskLive, ({ props }) =>
  h('p', `task ${props.task}`),
);

export const FilesView = View.make(FilesLive, ({ props }) =>
  h('p', `files by ${props.sort}`),
);

export const PostView = View.make(PostLive, ({ props }) =>
  h('article', props.title),
);

export const SettingsView = View.make(SettingsLive, ({ props }) =>
  h('p', [
    `settings ${props.tab} `,
    Router.link({ to: routes.Settings({}), exact: true }, 'here'),
  ]),
);

const BrokenView = View.make(BrokenLive, () => {
  if (seen.breaks) throw seen.breaks;
  return h('p', 'mended');
});

const failed = ({
  error,
  retry,
}: {
  readonly error: unknown;
  readonly retry: () => void;
}) =>
  h(
    'button',
    { attrs: { type: 'button' }, on: { click: retry } },
    `failed: ${error instanceof Error ? error.message : ''}`,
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
      layout: ({ match, children }) =>
        h('div', [`blog of ${match.data.posts.length} `, children]),
      pending: h('p', 'loading blog'),
      routes: {
        Post: {
          view: PostView,
          props: ({ data }) => ({ title: data.title }),
          pending: h('p', 'loading post'),
          error: failed,
        },
      },
    },
    Settings: {
      view: SettingsView,
      props: ({ query }) => ({ tab: query.tab ?? 'general' }),
    },
    Lab: { view: View.lazy(LabLive, () => import('./lab.ts'), { id: 'lab' }) },
    Broken: { view: BrokenView, error: failed },
  },
});

export const Bare = Router.mount(bareRoutes, {
  routes: {
    Top: {
      view: View.make(TopLive, () => h('p', 'top')),
      routes: { Leaf: {} },
    },
  },
});
