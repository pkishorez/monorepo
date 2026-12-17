import { Context, Layer, Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import { View } from '../../view/public.ts';
import { Router } from '../public.ts';
import type { Navigation } from '../../../../shared/routing/public.ts';
import type { Needs } from '../../../../core/index.ts';
import type { RouterInput } from '../../../../shared/routing/types.ts';
import {
  FilesView,
  HomeView,
  PostView,
  ProjectView,
  SettingsView,
  ShellView,
  TaskView,
} from '../../tests/routed.ts';
import { places } from '../../../tests/fixture/routes.ts';

const routes = Router.define(places);

const blog = {
  layout: () => null,
  routes: {
    Post: {
      view: PostView,
      props: ({ data }: { readonly data: { readonly title: string } }) => ({
        title: data.title,
      }),
    },
  },
};

const projects = {
  view: ProjectView,
  props: ({ params }: { readonly params: { readonly id: number } }) => ({
    id: params.id,
  }),
  routes: {
    Task: {
      view: TaskView,
      props: ({ params }: { readonly params: { readonly task: string } }) => ({
        task: params.task,
      }),
    },
    Files: { view: FilesView, props: () => ({ sort: 'name' }) },
  },
};

const settings = { view: SettingsView, props: () => ({ tab: 'a' }) };

Router.mount(routes, {
  view: ShellView,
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
          props: ({ params }) => {
            expectTypeOf(params).toEqualTypeOf<{
              readonly id: number;
              readonly task: string;
            }>();
            return { task: params.task };
          },
        },
        Files: {
          view: FilesView,
          props: ({ query }) => {
            expectTypeOf(query).toEqualTypeOf<{ readonly sort?: string }>();
            return { sort: query.sort ?? 'name' };
          },
        },
      },
    },
    Blog: {
      layout: ({ children, match }) => {
        expectTypeOf(match.data).toEqualTypeOf<{
          readonly posts: ReadonlyArray<string>;
        }>();
        return children;
      },
      routes: {
        Post: {
          view: PostView,
          props: ({ data }) => {
            expectTypeOf(data).toEqualTypeOf<{ readonly title: string }>();
            return { title: data.title };
          },
        },
      },
    },
    Settings: settings,
  },
});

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
    Settings: settings,
    // @ts-expect-error: no Route is named Extra
    Extra: { view: HomeView },
  },
});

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
    // @ts-expect-error: Home's Actor takes no Props
    Home: { view: HomeView, props: () => ({}) },
    Projects: projects,
    Blog: blog,
    Settings: settings,
  },
});

Router.mount(routes, {
  routes: {
    Home: { view: HomeView },
    Projects: projects,
    Blog: blog,
    // @ts-expect-error: SettingsPage's Actor needs its Props
    Settings: { view: SettingsView },
  },
});

Router.mount(routes, {
  routes: {
    Home: { view: HomeView },
    // @ts-expect-error: Projects has child Routes, so it names them
    Projects: { view: ProjectView, props: () => ({ id: 1 }) },
    Blog: blog,
    Settings: settings,
  },
});

const Needy = Actor.define('Needy', { props: { must: Schema.String } }).build(
  {},
);

Router.mount(routes, {
  // @ts-expect-error: the root's Actor gets no Props from a Route
  view: View.make(Needy, () => null),
  routes: {
    Home: { view: HomeView },
    Projects: projects,
    Blog: blog,
    Settings: settings,
  },
});

Router.mount(routes, {
  layout: ({ children, match }) => {
    expectTypeOf(match.params).toEqualTypeOf<{}>();
    return children;
  },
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
      layout: ({ children }) => children,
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

const App = Router.mount(routes, {
  routes: {
    Home: { view: HomeView },
    Projects: projects,
    Blog: blog,
    Settings: settings,
  },
});

expectTypeOf(App.startAt('/')).toEqualTypeOf<RouterInput>();
expectTypeOf(App.routes).toEqualTypeOf(routes);
expectTypeOf<Parameters<typeof App.preload>[0]>().toEqualTypeOf<
  string | ReturnType<typeof routes.Home>
>();
View.app(App);
expectTypeOf(Router.push(routes.Home())).toHaveProperty('name');
expectTypeOf<Navigation>().not.toBeNever();

class Session extends Context.Service<Session, { readonly user: string }>()(
  'Session',
) {}
class Clock extends Context.Service<Clock, { readonly now: number }>()(
  'Clock',
) {}

const UsesSession = Actor.define('UsesSession', {
  requires: [Session, Clock],
}).build({});
const UsesSessionView = View.make(UsesSession, () => null);
const GivesSession = Actor.define('GivesSession', {}).build({
  provides: {
    capabilities: [Session],
    layer: () => Layer.succeed(Session, { user: 'ada' }),
  },
});
const GivesSessionView = View.make(GivesSession, () => null);
const GivesProject = Actor.define('GivesProject', {
  props: { id: Schema.Number },
}).build({
  provides: {
    capabilities: [Session],
    layer: () => Layer.succeed(Session, { user: 'ada' }),
  },
});
const GivesProjectView = View.make(GivesProject, () => null);
const NeedsSessionTask = Actor.define('NeedsSessionTask', {
  props: { task: Schema.String },
  requires: [Session],
}).build({});
const NeedsSessionTaskView = View.make(NeedsSessionTask, () => null);

const everyRoute = (home: typeof UsesSessionView | typeof HomeView) =>
  ({
    Home: { view: home },
    Projects: projects,
    Blog: blog,
    Settings: settings,
  }) as const;

const ByTheRoot = Router.mount(routes, {
  view: GivesSessionView,
  routes: everyRoute(UsesSessionView),
});
expectTypeOf<Needs<typeof ByTheRoot.actor>>().toEqualTypeOf<Clock>();

const Unprovided = Router.mount(routes, {
  routes: everyRoute(UsesSessionView),
});
expectTypeOf<Needs<typeof Unprovided.actor>>().toEqualTypeOf<Session | Clock>();

const ByAParent = Router.mount(routes, {
  routes: {
    Home: { view: HomeView },
    Projects: {
      view: GivesProjectView,
      props: ({ params }) => ({ id: params.id }),
      routes: {
        Task: {
          view: NeedsSessionTaskView,
          props: ({ params }) => ({ task: params.task }),
        },
        Files: { view: FilesView, props: () => ({ sort: 'name' }) },
      },
    },
    Blog: blog,
    Settings: settings,
  },
});
expectTypeOf<Needs<typeof ByAParent.actor>>().toBeNever();
