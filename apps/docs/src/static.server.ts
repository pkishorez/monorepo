import { Effect } from 'effect';
import { Start } from '@kestack/kabuki/start/static';
import { bigPicture } from './client/views/std-toolkit/big-picture/index.ts';
import { routes } from './routes.ts';

export default Start.static(routes, {
  routes: {
    'StdToolkit.Topic': {
      paths: () => Effect.succeed(bigPicture.map(({ id }) => ({ topic: id }))),
    },
  },
});
