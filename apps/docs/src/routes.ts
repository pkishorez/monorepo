import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/next/routing';
import {
  DUNE_CONTENTS,
  EXAMPLES,
  EXAMPLE_NAMES,
  KABUKI_CONTENTS,
  NAME,
  STD_TOOLKIT_CONTENTS,
  WEB_PLATFORM_CONTENTS,
  about,
  packageOf,
} from './content/index.ts';
import type { Contents } from './content/index.ts';

const docAt = <S extends string>(id: string, contents: Contents<S>) =>
  Route.at('/:slug', {
    params: { slug: Schema.Literals(contents.slugs) },
    metadata: ({ params }) => {
      const doc = contents.docOf(params.slug);
      return about(
        `/${id}/${params.slug}`,
        `${doc.title} · ${id}`,
        doc.summary,
      );
    },
  });

const kabukiDemo = <const P extends string>(
  path: P,
  title: string,
  description: string,
) =>
  Route.at(path, {
    metadata: about(`/kabuki${path}`, `${title} · kabuki`, description),
  });

export const routes = Router.define(
  {
    Home: Route.at('/', {
      metadata: about('/', 'Home', 'Everything I build, in one monorepo.'),
    }),
    Kabuki: Route.at('/kabuki', {
      metadata: about('/kabuki', 'kabuki', packageOf('kabuki').pitch),
      children: {
        Doc: docAt('kabuki', KABUKI_CONTENTS),
        Demo: kabukiDemo(
          '/demos/opening-an-app',
          'Opening an app',
          'An app opening, drawn as the tree of kabuki Actors it is: States, Children, Workers, Commands and Capabilities, with Time Travel.',
        ),
        TodosDemo: kabukiDemo(
          '/demos/todos',
          'To-dos',
          'A to-do list drawn as the kabuki Actors it is: a filter held as a State, a to-do per Actor, with Time Travel.',
        ),
        StageDemo: kabukiDemo(
          '/demos/stage',
          'Stage',
          'A kabuki demo staged to be watched: the app over its tree of Actors, and its Timeline.',
        ),
        SnakeRecord: kabukiDemo(
          '/demos/snake/record',
          'Snake, to record',
          'The Snake demo staged as a square video: the game, its tree of Actors, and its Timeline.',
        ),
      },
    }),
    StdToolkit: Route.at('/std-toolkit', {
      metadata: about(
        '/std-toolkit',
        'std-toolkit',
        packageOf('std-toolkit').pitch,
      ),
      children: { Doc: docAt('std-toolkit', STD_TOOLKIT_CONTENTS) },
    }),
    WebPlatform: Route.at('/web-platform', {
      metadata: about(
        '/web-platform',
        'web-platform',
        packageOf('web-platform').pitch,
      ),
      children: {
        Doc: docAt('web-platform', WEB_PLATFORM_CONTENTS),
        Example: Route.at('/examples/:example', {
          params: { example: Schema.Literals(EXAMPLE_NAMES) },
          metadata: ({ params }) =>
            about(
              `/web-platform/examples/${params.example}`,
              EXAMPLES[params.example][0],
              EXAMPLES[params.example][1],
            ),
        }),
      },
    }),
    Dune: Route.at('/dune', {
      metadata: about('/dune', 'dune', packageOf('dune').pitch),
      children: { Doc: docAt('dune', DUNE_CONTENTS) },
    }),
  },
  {
    metadata: { meta: [{ property: 'og:site_name', content: NAME }] },
    notFound: { title: 'Not found', robots: 'noindex' },
    redirect: {
      '/kabuki/queries': (r) => r.Kabuki.Doc({ slug: 'outside-data' }),
      '/kabuki/mutations': (r) => r.StdToolkit.Doc({ slug: 'replica' }),
      '/std-toolkit/std-sync': (r) => r.StdToolkit.Doc({ slug: 'replica' }),
      '/std-toolkit/paced-updates': (r) =>
        r.StdToolkit.Doc({ slug: 'replica' }),
    },
  },
);

export type SiteRoute = typeof routes.schema.Type;
