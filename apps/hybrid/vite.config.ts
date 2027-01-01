import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    allowedHosts: ['.hybrid.kishore.computer', '.ts.net'],
  },
  plugins: [
    app({
      name: 'Hybrid',
      pwa: {
        dev: true,
        precache: { include: ['assets/*.wasm', 'assets/valley-*.svg'] },
      },
    }),
  ],
});
