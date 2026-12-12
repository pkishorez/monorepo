import { register } from 'tsx/esm/api';

register();
const { serve } = await import('@kestack/connect-plugin/server');
const { echoServer } = await import('./echo.ts');
serve(echoServer);
