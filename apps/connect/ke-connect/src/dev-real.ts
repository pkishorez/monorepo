import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { main } from './main.js';

const DEV_HOME = resolve(
  process.env['KE_CONNECT_DEV_HOME'] ??
    fileURLToPath(new URL('../../.dev/', import.meta.url)),
);

process.env['XDG_DATA_HOME'] = join(DEV_HOME, 'data');
process.env['XDG_STATE_HOME'] = join(DEV_HOME, 'state');
process.env['XDG_CACHE_HOME'] = join(DEV_HOME, 'cache');
process.env['LOCALAPPDATA'] = join(DEV_HOME, 'local');

main();
