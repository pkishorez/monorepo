import { app } from '@kestack/web-platform/app/vite/next';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    allowedHosts: ['.connect.kishore.computer', '.ts.net'],
  },
  plugins: [
    app({
      name: 'Connect',
      pwa: {
        neverCache: ['/rpc', '/auth', '/c/', '/p/', '/computers', '/releases/'],
        precache: { exclude: ['releases/**'] },
      },
    }),
  ],
});
