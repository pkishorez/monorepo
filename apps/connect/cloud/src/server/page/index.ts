import build from 'virtual:plugin-page/build';
import { type PageEnv, pageServer } from './serve.ts';

const served = pageServer(build);

export const servePage = (request: Request, env: PageEnv): Promise<Response> =>
  served(request, env);
