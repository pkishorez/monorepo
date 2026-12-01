import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { main } from './main.js';

const DEV_HOME = resolve(
  process.env['KE_CONNECT_DEV_HOME'] ??
    fileURLToPath(new URL('../../dev/.dev/', import.meta.url)),
);

process.env['XDG_DATA_HOME'] = join(DEV_HOME, 'share');
process.env['XDG_CACHE_HOME'] = join(DEV_HOME, 'cache');
process.env['LOCALAPPDATA'] = join(DEV_HOME, 'local');
if (process.env['TSX_TSCONFIG_PATH'])
  process.env['TSX_TSCONFIG_PATH'] = resolve(process.env['TSX_TSCONFIG_PATH']);

main();
