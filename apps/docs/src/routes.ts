import { Route, Router } from '@kestack/kabuki/routing';

const SITE = 'https://docs.kishore.app';
const DESCRIPTION = 'My software factory.';

const about = (path: string, title: string) => ({
  title,
  description: DESCRIPTION,
  canonical: `${SITE}${path}`,
  robots: 'noindex',
});

export const routes = Router.define(
  {
    Factory: Route.at('/', { metadata: about('/', 'kestack') }),
    StdToolkit: Route.at('/std-toolkit', {
      metadata: about('/std-toolkit', 'std-toolkit'),
      children: {
        Topic: Route.at('/:topic', {
          metadata: ({ params: { topic } }) =>
            about(
              `/std-toolkit/${topic}`,
              `${topic.replaceAll('-', ' ')} · std-toolkit`,
            ),
        }),
      },
    }),
  },
  { notFound: { title: 'Not found', robots: 'noindex' } },
);
