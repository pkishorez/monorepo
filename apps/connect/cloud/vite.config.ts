import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';
import { hubFiles } from './infra/hub-files.ts';
import { releases } from './infra/releases.ts';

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
        neverCache: ['/rpc', '/auth', '/c/', '/computers', '/releases/'],
        precache: { exclude: ['releases/**'] },
        ...(process.env['CONNECT_COMMIT']
          ? { version: { commit: process.env['CONNECT_COMMIT'] } }
          : {}),
      },
    }),
    hubFiles(),
    releases(),
  ],
});
