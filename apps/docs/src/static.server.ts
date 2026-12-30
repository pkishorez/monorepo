import { Start } from '@kestack/kabuki/start/static';
import { routes } from './routes.ts';

export default Start.static(routes, { routes: {} });
