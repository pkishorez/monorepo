import { Effect } from 'effect';
import { Start } from '../../../../../../shared/start/static.ts';
import { routes } from './app.ts';

export default Start.static(routes, {
  routes: {
    Post: {
      paths: () => Effect.succeed([{ slug: 'one' }]),
      data: ({ slug }) => Effect.succeed({ title: `<${slug}>` }),
    },
  },
});
