import { register } from 'tsx/esm/api';

register();
const { serve } = await import('@kestack/connect-plugin/server');
const { failingServer } = await import('./echo.ts');
serve(failingServer);
