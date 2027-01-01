import { Effect } from 'effect';
import { Start } from '@kestack/kabuki/start/static';
import { hasBigPicture } from './client/views/package/index.ts';
import { PACKAGES } from './client/views/shared/packages/index.ts';
import { routes } from './routes.ts';

export default Start.static(routes, {
  routes: {
    Package: {
      paths: () => Effect.succeed(PACKAGES.map(({ name }) => ({ name }))),
    },
    'Package.BigPicture': {
      paths: () =>
        Effect.succeed(
          PACKAGES.filter(({ name }) => hasBigPicture(name)).map(
            ({ name }) => ({ name }),
          ),
        ),
    },
  },
});
