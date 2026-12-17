import './app.css';
import { Schema } from 'effect';
import { Actor } from '../../../../../../core/index.ts';
import { View, h } from '../../../../view/public.ts';
import { Router } from '../../../../routing/public.ts';
import { Start } from '../../../public.ts';
import type { DocumentProps } from '../../../types.ts';
import { LabLive } from './lab.ts';
import { routes } from './routes.ts';

const ShellLive = Actor.define('FixtureShell', {
  model: { clicks: Schema.Number },
  message: { Clicked: {} },
}).build({
  init: () => ({ model: { clicks: 0 } }),
  on: { Clicked: (_, { model }) => ({ model: { clicks: model.clicks + 1 } }) },
});

const HomeLive = Actor.define('FixtureHome', {}).build({});
const BlogLive = Actor.define('FixtureBlog', {
  props: { posts: Schema.Array(Schema.String) },
}).build({});
const PostLive = Actor.define('FixturePost', {
  props: { title: Schema.String, body: Schema.String },
}).build({});
const PlainLive = Actor.define('FixturePlain', {
  props: { name: Schema.String },
}).build({});

const ShellView = View.make(ShellLive, ({ model, send }) =>
  h('main.stamp', [
    h('nav', [
      Router.link({ to: routes.Home() }, 'home'),
      ' ',
      Router.link({ to: routes.Blog.Post({ slug: 'hello' }) }, 'hello'),
    ]),
    h(
      'button',
      {
        attrs: { type: 'button' },
        on: { click: () => send({ _tag: 'Clicked' }) },
      },
      ['clicked ', model.clicks],
    ),
    Router.outlet(),
  ]),
);

const HomeView = View.make(HomeLive, () => h('h1', 'Welcome'));
const BlogView = View.make(BlogLive, ({ props }) =>
  h('section', [
    h('p', `${props.posts.length} posts`),
    Router.outlet(h('p', 'pick a post')),
  ]),
);
const PostView = View.make(PostLive, ({ props }) =>
  h('article', [h('h2', props.title), h('p', props.body)]),
);
const PlainView = View.make(PlainLive, ({ props }) => h('p', props.name));

export const App = Router.mount(routes, {
  view: ShellView,
  notFound: ({ path }) => h('p', `nothing at ${path}`),
  routes: {
    Home: { view: HomeView },
    Blog: {
      view: BlogView,
      props: ({ data }) => ({ posts: data.posts }),
      pending: h('p', 'loading the blog'),
      routes: {
        Post: {
          view: PostView,
          props: ({ data }) => ({ title: data.title, body: data.body }),
          pending: h('p', 'loading the post'),
        },
      },
    },
    Lab: { view: View.lazy(LabLive, () => import('./lab.view.ts')) },
    Hidden: { view: PlainView, props: () => ({ name: 'hidden' }) },
    Settings: { view: PlainView, props: () => ({ name: 'settings' }) },
  },
});

const document = (page: DocumentProps) =>
  h('html', { attrs: { lang: 'en' } }, [
    h('head', [
      ...Start.head(page, 'width=device-width'),
      h('link', { attrs: { rel: 'icon', href: '/favicon.svg' } }),
    ]),
    h('body', [page.children, ...Start.scripts(page)]),
  ]);

export default Start.app({
  routed: App,
  name: 'fixture',
  document,
  loading: h('p.splash', 'Loading…'),
});
