import { Router } from '@kestack/kabuki/react/routing';
import { Start } from '@kestack/kabuki/react/start';
import { document } from '@kestack/web-platform/app/document';
import { routes } from './routes.ts';
import { Frame, Theme } from './client/views/shared/frame/index.ts';
import { FactoryView } from './client/views/factory/index.ts';
import { LessonView, PackageView } from './client/views/package/index.ts';
import './client/styles.css';

const NotFound = () => (
  <main className="grid flex-1 place-items-center text-lede">
    Nothing here.
  </main>
);

export const App = Router.mount(routes, {
  layout: Frame,
  notFound: NotFound,
  routes: {
    Factory: { view: FactoryView },
    Package: {
      view: PackageView,
      props: ({ params }) => ({ name: params.name }),
      routes: {
        Lesson: {
          view: LessonView,
          props: ({ params }) => ({ name: params.name, lesson: params.lesson }),
        },
      },
    },
  },
});

export default Start.app({
  routed: App,
  name: 'docs',
  loading: null,
  ...document({
    theme: Theme,
    prompts: { update: 'reload', install: 'off' },
    head: (
      <>
        <link
          rel="icon"
          type="image/svg+xml"
          href="/favicon.svg"
          data-theme-href="/favicon-{theme}.svg"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="96x96"
          href="/favicon-96x96.png"
        />
      </>
    ),
  }),
});
