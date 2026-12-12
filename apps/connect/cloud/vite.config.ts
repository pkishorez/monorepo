import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';
import { hubFiles } from './infra/hub-files.ts';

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
        neverCache: ['/rpc', '/auth', '/c/', '/computers'],
        ...(process.env['CONNECT_COMMIT']
          ? { version: { commit: process.env['CONNECT_COMMIT'] } }
          : {}),
      },
    }),
    hubFiles(),
  ],
});
