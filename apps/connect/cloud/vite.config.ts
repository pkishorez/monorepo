import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';
import { pageEntry } from './infra/page-entry.ts';

export default defineConfig({
  server: {
    allowedHosts: ['.connect.kishore.computer', '.ts.net'],
  },
  plugins: [
    app({
      name: 'Connect',
      platform: cloudflare(),
      app: 'src/start',
      pwa: {
        neverCache: ['/rpc', '/auth', '/registry/'],
        ...(process.env['CONNECT_COMMIT']
          ? { version: { commit: process.env['CONNECT_COMMIT'] } }
          : {}),
      },
    }),
    pageEntry(),
  ],
});
