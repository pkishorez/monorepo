import { html as markup } from 'lit-html';
import { Schema } from 'effect';
import { Actor } from '../../../../../../core/index.ts';
import { Route } from '../../../../../../shared/routing/public.ts';
import { Router } from '../../../../routing/public.ts';
import { View } from '../../../../view/public.ts';
import { Start } from '../../../public.ts';

export const routes = Router.define({
  Home: Route.at('/'),
  Post: Route.at('/blog/:slug', {
    data: Schema.Struct({ title: Schema.String }),
  }),
});

const HomeLive = Actor.define('Home', {}).build({});
const PostLive = Actor.define('PostPage', {
  props: { title: Schema.String },
}).build({});

export default Start.app({
  routed: Router.mount(routes, {
    routes: {
      Home: {
        view: View.make(
          HomeLive,
          (self) =>
            markup`<a href=${Router.link(self, { to: routes.Post({ slug: 'one' }) })}>one</a>`,
        ),
      },
      Post: {
        view: View.make(
          PostLive,
          ({ props }) => markup`<h2 title=${props.title}>${props.title}</h2>`,
        ),
        props: ({ data }) => ({ title: data.title }),
      },
    },
  }),
  loading: markup`<p>loading</p>`,
});
