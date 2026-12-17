import { html as markup, nothing } from 'lit-html';
import {
  BrokenLive,
  FilesLive,
  HomeLive,
  PostLive,
  LabLive,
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

export const ShellView = View.make(ShellLive, (self) => {
  const { model, send } = self;
  const router = Router.state<typeof routes>(self);
  const place = router.route?._tag ?? `lost ${router.notFound}`;
  const blocker = Router.blocker(
    self,
    () => seen.blocks,
    (now) => {
      seen.blocker = now;
      return nothing;
    },
  );
  return markup`<main><output data-navigating=${router.navigating} data-back=${router.canGoBack} data-forward=${router.canGoForward} data-title=${router.metadata.title ?? nothing}>${place} ${router.move.kind}</output><button type="button" @click=${() => send({ _tag: 'Clicked' })}>clicked ${model.clicks}</button>${Router.outlet(self, markup`<p>index</p>`)}${blocker}</main>`;
});

export const HomeView = View.make(
  HomeLive,
  (self) =>
    markup`<p>home<a href=${Router.link(self, { to: routes.Settings({}) })}>settings</a><a href=${Router.link(self, { to: routes.Blog.Post({ slug: 'hello' }) })}>hello</a><a href=${Router.link(self, { to: routes.Lab() })}>lab</a></p>`,
);

export const ProjectView = View.make(
  ProjectLive,
  (self) =>
    markup`<section>project ${self.props.id} ${Router.outlet(self, markup`<p>project index</p>`)}</section>`,
);

export const TaskView = View.make(
  TaskLive,
  ({ props }) => markup`<p>task ${props.task}</p>`,
);

export const FilesView = View.make(
  FilesLive,
  ({ props }) => markup`<p>files by ${props.sort}</p>`,
);

export const PostView = View.make(
  PostLive,
  ({ props }) => markup`<article>${props.title}</article>`,
);

export const SettingsView = View.make(
  SettingsLive,
  (self) =>
    markup`<p>settings ${self.props.tab}<a href=${Router.link(self, { to: routes.Settings({}), exact: true })}>here</a></p>`,
);

const BrokenView = View.make(BrokenLive, () => {
  if (seen.breaks) throw seen.breaks;
  return markup`<p>mended</p>`;
});

const failed = ({
  error,
  retry,
}: {
  readonly error: unknown;
  readonly retry: () => void;
}) =>
  markup`<button type="button" @click=${retry}>failed: ${error instanceof Error ? error.message : ''}</button>`;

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
      layout: ({ match, outlet }) =>
        markup`<div>blog of ${match.data.posts.length} ${outlet}</div>`,
      pending: markup`<p>loading blog</p>`,
      routes: {
        Post: {
          view: PostView,
          props: ({ data }) => ({ title: data.title }),
          pending: markup`<p>loading post</p>`,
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
      view: View.make(TopLive, () => markup`<p>top</p>`),
      routes: { Leaf: {} },
    },
  },
});
