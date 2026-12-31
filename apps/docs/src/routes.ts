import { Route, Router } from '@kestack/kabuki/routing';

const SITE = 'https://docs.kishore.app';

const titled = (title: string) => ({
  title,
  description: 'My software factory.',
  robots: 'noindex',
});

export const routes = Router.define(
  {
    Factory: Route.at('/', {
      metadata: { ...titled('kestack'), canonical: SITE },
    }),
    Package: Route.at('/:name', {
      metadata: ({ params: { name } }) => titled(name),
      children: {
        Lesson: Route.at('/:lesson', {
          metadata: ({ params: { lesson } }) =>
            titled(lesson.replaceAll('-', ' ')),
        }),
      },
    }),
  },
  { notFound: { title: 'Not found', robots: 'noindex' } },
);
