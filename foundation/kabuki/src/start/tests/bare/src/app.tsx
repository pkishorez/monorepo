import { Start } from '../../../app/index.ts';
import { AppView } from '../../app/src/app.tsx';
import { router } from '../../app/src/routes.ts';

export default Start.app({ router, view: AppView });
