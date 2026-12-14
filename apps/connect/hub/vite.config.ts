import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';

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
        neverCache: ['/rpc', '/auth', '/c/', '/p/', '/computers', '/releases/'],
        precache: { exclude: ['releases/**'] },
      },
    }),
  ],
});
