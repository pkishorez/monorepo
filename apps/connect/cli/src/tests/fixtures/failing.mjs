import { register } from 'tsx/esm/api';

register();
const { serve } = await import('@kestack/connect-plugin/node');
const { failingServer } = await import('./echo.ts');
serve(failingServer);
