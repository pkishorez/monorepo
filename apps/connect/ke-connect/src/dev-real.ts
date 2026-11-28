import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { main } from './main.js';

const DEV = fileURLToPath(new URL('../../.dev/', import.meta.url));

process.env['XDG_DATA_HOME'] = join(DEV, 'data');
process.env['XDG_STATE_HOME'] = join(DEV, 'state');
process.env['XDG_CACHE_HOME'] = join(DEV, 'cache');
process.env['LOCALAPPDATA'] = join(DEV, 'local');

main();
