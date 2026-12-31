import { Effect } from 'effect';
import { Start } from '@kestack/kabuki/start/static';
import { lessonsIn } from './client/views/package/index.ts';
import { PACKAGES } from './client/views/shared/packages/index.ts';
import { routes } from './routes.ts';

export default Start.static(routes, {
  routes: {
    Package: {
      paths: () => Effect.succeed(PACKAGES.map(({ name }) => ({ name }))),
    },
    'Package.Lesson': {
      paths: () =>
        Effect.succeed(
          PACKAGES.flatMap(({ name }) =>
            lessonsIn(name).map(({ id }) => ({ name, lesson: id })),
          ),
        ),
    },
  },
});
