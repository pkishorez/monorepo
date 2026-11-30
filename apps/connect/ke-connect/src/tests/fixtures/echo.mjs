import { register } from 'tsx/esm/api';

register();
const { serve } = await import('../../plugin/node.ts');
const { echoServer } = await import('./echo.ts');
serve(echoServer);
