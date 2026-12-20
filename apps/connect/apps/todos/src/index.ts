import pkg from '../package.json' with { type: 'json' };
import server from './app-server.ts';
import ui from './app-ui.tsx';

export const manifest = { ...pkg.connect, version: pkg.version };

export { server, ui };
