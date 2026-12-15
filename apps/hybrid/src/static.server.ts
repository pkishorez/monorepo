import { Start } from '@kestack/kabuki/start/static';
import { routes } from './pages/index.ts';

export default Start.static(routes, { routes: {} });
