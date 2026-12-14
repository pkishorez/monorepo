import './app.css';
import { Schema } from 'effect';
import { Actor } from '../../../../../core/index.ts';
import { View } from '../../../../../react/index.ts';
import { Router } from '../../../../routing/public.ts';
import { Start } from '../../../public.ts';
import type { DocumentProps } from '../../../public.ts';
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

const ShellView = View.make(ShellLive, ({ model, send }) => (
  <main className="stamp">
    <nav>
      <Router.Link to={routes.Home()}>home</Router.Link>{' '}
      <Router.Link to={routes.Blog.Post({ slug: 'hello' })}>hello</Router.Link>
    </nav>
    <button type="button" onClick={() => send({ _tag: 'Clicked' })}>
      clicked {model.clicks}
    </button>
    <Router.Outlet />
  </main>
));

const HomeView = View.make(HomeLive, () => <h1>Welcome</h1>);
const BlogView = View.make(BlogLive, ({ props }) => (
  <section>
    <p>{props.posts.length} posts</p>
    <Router.Outlet fallback={<p>pick a post</p>} />
  </section>
));
const PostView = View.make(PostLive, ({ props }) => (
  <article>
    <h2>{props.title}</h2>
    <p>{props.body}</p>
  </article>
));
const PlainView = View.make(PlainLive, ({ props }) => <p>{props.name}</p>);

export const App = Router.mount(routes, {
  view: ShellView,
  notFound: ({ path }) => <p>nothing at {path}</p>,
  routes: {
    Home: { view: HomeView },
    Blog: {
      view: BlogView,
      props: ({ data }) => ({ posts: data.posts }),
      pending: <p>loading the blog</p>,
      routes: {
        Post: {
          view: PostView,
          props: ({ data }) => ({ title: data.title, body: data.body }),
          pending: <p>loading the post</p>,
        },
      },
    },
    Lab: { view: View.lazy(LabLive, () => import('./lab.view.tsx')) },
    Hidden: { view: PlainView, props: () => ({ name: 'hidden' }) },
    Settings: { view: PlainView, props: () => ({ name: 'settings' }) },
  },
});

const Document = ({ children }: DocumentProps) => (
  <html lang="en">
    <head>
      <Start.Head viewport="width=device-width" />
      <link rel="icon" href="/favicon.svg" />
    </head>
    <body>
      {children}
      <Start.Scripts />
    </body>
  </html>
);

export default Start.app({
  routed: App,
  name: 'fixture',
  document: Document,
  loading: <p className="splash">Loading…</p>,
});
