import { CONNECT } from '@kestack/connect-sdk/contract';
import pkg from '../package.json' with { type: 'json' };
import server from './app-server.ts';
import ui from './app-ui.tsx';

export const manifest = { ...pkg.connect, connect: CONNECT };

export { server, ui };
