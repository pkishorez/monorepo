/* @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import { Context, Layer } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import type { Needs } from '../../../../core/index.ts';
import type { RouterInput } from '../../../../shared/routing/types.ts';
import { places } from '../../../tests/fixture/routes.ts';
import {
  FilesView,
  HomeView,
  PostView,
  ProjectView,
  SettingsView,
  ShellView,
  TaskView,
} from '../../tests/routed.tsx';
import { View } from '../../view/public.ts';
import { Router } from '../public.ts';

const routes = Router.define(places);

const App = Router.mount(routes, {
  view: ShellView,
  notFound: ({ path }) => <p>{path.length}</p>,
  error: ({ error, retry }) => {
    expectTypeOf(error).toBeUnknown();
    return (
      <button type="button" onClick={retry}>
        again
      </button>
    );
  },
  pending: 'loading',
  routes: {
    Home: { view: HomeView },
    Projects: {
      view: ProjectView,
      props: (match) => {
        expectTypeOf(match.params).toEqualTypeOf<{ readonly id: number }>();
        return { id: match.params.id };
      },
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
      layout: ({ children, match }) => {
        expectTypeOf(match.data).toEqualTypeOf<{
          readonly posts: ReadonlyArray<string>;
        }>();
        expectTypeOf(children).toEqualTypeOf<ComponentChildren>();
        return <div class="blog">{children}</div>;
      },
      routes: {
        Post: { view: PostView, props: ({ data }) => ({ title: data.title }) },
      },
    },
    Settings: {
      view: SettingsView,
      props: ({ query }) => ({ tab: query.tab ?? 'a' }),
    },
  },
});

expectTypeOf(App.startAt('/')).toEqualTypeOf<RouterInput>();
expectTypeOf(App.routes).toEqualTypeOf(routes);
View.app(App);

const projects = {
  view: ProjectView,
  props: ({ params }: { readonly params: { readonly id: number } }) => ({
    id: params.id,
  }),
  routes: {
    Task: { view: TaskView, props: () => ({ task: 'a' }) },
    Files: { view: FilesView, props: () => ({ sort: 'name' }) },
  },
};
const blog = {
  layout: () => null,
  routes: { Post: { view: PostView, props: () => ({ title: 'a' }) } },
};
const settings = { view: SettingsView, props: () => ({ tab: 'a' }) };

Router.mount(
  routes,
  // @ts-expect-error: Settings has no node
  { routes: { Home: { view: HomeView }, Projects: projects, Blog: blog } },
);

Router.mount(routes, {
  routes: {
    Home: { view: HomeView },
    Projects: projects,
    Blog: blog,
    Settings: {
      view: SettingsView,
      // @ts-expect-error: SettingsPage's Props are { tab: string }
      props: () => ({ tab: 1 }),
    },
  },
});

Router.mount(routes, {
  routes: {
    Home: { view: HomeView },
    Projects: projects,
    Blog: blog,
    Settings: settings,
    // @ts-expect-error: no Route is named Extra
    Extra: { view: HomeView },
  },
});

class Session extends Context.Service<Session, { readonly user: string }>()(
  'Session',
) {}
const Asks = Actor.define('Asks', { requires: [Session] }).build({});
const AsksView = View.make(Asks, () => null);
const GivesView = View.make(
  Actor.define('Gives', {}).build({
    provides: {
      capabilities: [Session],
      layer: () => Layer.succeed(Session, { user: 'ada' }),
    },
  }),
  () => null,
);
const all = {
  Home: { view: AsksView },
  Projects: projects,
  Blog: blog,
  Settings: settings,
} as const;

const Unprovided = Router.mount(routes, { routes: all });
expectTypeOf<Needs<typeof Unprovided.actor>>().toEqualTypeOf<Session>();
const Provided = Router.mount(routes, { view: GivesView, routes: all });
expectTypeOf<Needs<typeof Provided.actor>>().toBeNever();

export const links = [
  <Router.Link
    to={routes.Home()}
    class="link"
    target="_blank"
    onClick={(event) => {
      expectTypeOf(event.currentTarget).toEqualTypeOf<HTMLAnchorElement>();
    }}
  />,
  // @ts-expect-error a Link goes to a Route, never a string
  <Router.Link to="/" />,
  // @ts-expect-error its href is its Route's
  <Router.Link to={routes.Home()} href="/" />,
];
