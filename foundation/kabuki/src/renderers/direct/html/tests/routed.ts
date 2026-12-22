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
} from '../../../tests/fixture/routes.ts';
import { seen } from '../../../tests/fixture/seen.ts';
import { Router } from '../routing/public.ts';
import { View } from '../view/public.ts';
import { html } from '../view/index.ts';
import type { Self } from '../view/index.ts';
import type { Parts } from '../routing/frame.ts';
const state = (self: Self) => Router.state<typeof routes>(self);
const ShellView = View.make(ShellLive, (h) =>
  h.main.children(
    h.output
      .attr('data-navigating', (s) => String(state(s).navigating))
      .attr('data-back', (s) => String(state(s).canGoBack))
      .attr('data-forward', (s) => String(state(s).canGoForward))
      .attr('data-title', (s) => state(s).metadata.title ?? undefined)
      .children((s) => {
        const router = state(s);
        return (
          (router.route?._tag ?? 'lost ' + router.notFound) +
          ' ' +
          router.move.kind
        );
      }),
    h.button
      .type('button')
      .on('click', { _tag: 'Clicked' })
      .children('clicked ', (s) => s.model.clicks),
    Router.outlet(h, h.p.children('index')),
    Router.blocker(
      h,
      () => seen.blocks,
      (b) => {
        seen.blocker = b;
        return null;
      },
    ),
  ),
);
const HomeView = View.make(HomeLive, (h) =>
  h.p.children(
    'home',
    Router.link(h, { to: routes.Settings({}), children: 'settings' }),
    Router.link(h, {
      to: routes.Blog.Post({ slug: 'hello' }),
      children: 'hello',
    }),
    Router.link(h, { to: routes.Lab(), children: 'lab' }),
  ),
);
const ProjectView = View.make(ProjectLive, (h) =>
  h.section.children(
    'project ',
    (s) => s.props.id,
    ' ',
    Router.outlet(h, h.p.children('project index')),
  ),
);
const TaskView = View.make(TaskLive, (h) =>
  h.p.children('task ', (s) => s.props.task),
);
const FilesView = View.make(FilesLive, (h) =>
  h.p.children('files by ', (s) => s.props.sort),
);
const PostView = View.make(PostLive, (h) =>
  h.article.children((s) => s.props.title),
);
const SettingsView = View.make(SettingsLive, (h) =>
  h.p.children(
    'settings ',
    (s) => s.props.tab,
    Router.link(h, { to: routes.Settings({}), exact: true, children: 'here' }),
  ),
);
const BrokenView = View.make(BrokenLive, (h) =>
  h.p.children(() => {
    if (seen.breaks) throw seen.breaks;
    return 'mended';
  }),
);
const failed: Parts['error'] = ({ h, error, retry }) =>
  h.button
    .type('button')
    .on('click', () => {
      retry();
      return undefined;
    })
    .children('failed: ', error instanceof Error ? error.message : '');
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
      layout: ({ h, match, outlet }) =>
        h.div.children('blog of ', match.data.posts.length, ' ', outlet),
      pending: html.p.children('loading blog'),
      routes: {
        Post: {
          view: PostView,
          props: ({ data }) => ({ title: data.title }),
          pending: html.p.children('loading post'),
          error: failed,
        },
      },
    },
    Settings: {
      view: SettingsView,
      props: ({ query }) => ({ tab: query.tab ?? 'general' }),
    },
    Lab: { view: View.make(LabLive, (h) => h.p.children('the lab')) },
    Broken: { view: BrokenView, error: failed },
  },
});

export const Bare = Router.mount(bareRoutes, {
  routes: {
    Top: {
      view: View.make(TopLive, (h) => h.p.children('top')),
      routes: { Leaf: {} },
    },
  },
});
