import { register } from 'tsx/esm/api';

register();
const { serve } = await import('@kestack/connect-plugin/node');
const { echoServer } = await import('./echo.ts');
serve(echoServer);
