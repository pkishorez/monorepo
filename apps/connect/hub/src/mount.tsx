import { Router } from '@kestack/kabuki/react/routing';
import { DeviceView } from './actor-device/index.ts';
import { routes } from './routes.ts';

export const App = Router.mount(routes, {
  view: DeviceView,
  notFound: () => null,
  routes: { Home: {} },
});
