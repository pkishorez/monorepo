import { register } from 'tsx/esm/api';

register();
const { serve } = await import('../../plugin/node.ts');
const { failingServer } = await import('./echo.ts');
serve(failingServer);
