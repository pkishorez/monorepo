import { join } from 'node:path';
import { createBuilder, mergeConfig } from 'vite';
import { cloudUi } from '../cloud-ui.vite.ts';

const builder = await createBuilder(
  mergeConfig(cloudUi({ reset: 0 }), {
    root: join(import.meta.dirname, '..'),
    configFile: false,
    logLevel: 'warn',
  }),
);
await builder.buildApp();
